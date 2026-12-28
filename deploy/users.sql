-- The three users of the database and what each may do. users.sh runs this with the passwords.
--   ismatimes_owner   changes tables: only for updates of the database and for a restore
--   ismatimes_web     the website: reads and writes rows, nothing else
--   ismatimes_backup  reads, and never writes
-- The master account "ismatimes" stays inside the database container. Safe to run again.
do $$
declare
  part text;
  thing record;
begin
  foreach part in array array['owner', 'web', 'backup'] loop
    if not exists (select from pg_roles where rolname = 'ismatimes_' || part) then
      execute format('create role %I', 'ismatimes_' || part);
    end if;
    execute format(
      'alter role %I login nosuperuser nocreatedb nocreaterole noreplication nobypassrls password %L',
      'ismatimes_' || part, current_setting('isma.' || part));
  end loop;

  execute format('alter database %I owner to ismatimes_owner', current_database());
  execute format('revoke all on database %I from public', current_database());
  execute format('revoke all on database %I from ismatimes_web, ismatimes_backup', current_database());
  execute format('grant connect on database %I to ismatimes_web, ismatimes_backup', current_database());

  -- Everything of ours belongs to the owner, also in a database that was made before these users.
  for thing in
    select c.oid::regclass as name from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'S')
      and pg_get_userbyid(c.relowner) <> 'ismatimes_owner'
      -- Parts of an extension stay as they are. The number of a column follows its table.
      and not exists (select from pg_depend d
        where d.classid = 'pg_class'::regclass and d.objid = c.oid and d.deptype in ('e', 'a', 'i'))
  loop
    execute format('alter table %s owner to ismatimes_owner', thing.name);
  end loop;
  for thing in
    select t.oid::regtype as name from pg_type t
    where t.typnamespace = 'public'::regnamespace and t.typtype in ('e', 'd')
      and pg_get_userbyid(t.typowner) <> 'ismatimes_owner'
      and not exists (select from pg_depend d
        where d.classid = 'pg_type'::regclass and d.objid = t.oid and d.deptype = 'e')
  loop
    execute format('alter type %s owner to ismatimes_owner', thing.name);
  end loop;
end $$;

-- The owner needs it as well: links between tables are checked with the owner's rights.
alter schema public owner to ismatimes_owner;
revoke all on schema public from public, ismatimes_web, ismatimes_backup;
grant usage on schema public to ismatimes_web, ismatimes_backup;

revoke all on all tables in schema public from ismatimes_web, ismatimes_backup;
revoke all on all sequences in schema public from ismatimes_web, ismatimes_backup;
grant select, insert, update, delete on all tables in schema public to ismatimes_web;
grant usage, select on all sequences in schema public to ismatimes_web;
grant select on all tables in schema public to ismatimes_backup;
grant select on all sequences in schema public to ismatimes_backup;

-- The same for tables that a later update adds.
alter default privileges for role ismatimes_owner in schema public
  grant select, insert, update, delete on tables to ismatimes_web;
alter default privileges for role ismatimes_owner in schema public
  grant usage, select on sequences to ismatimes_web;
alter default privileges for role ismatimes_owner in schema public
  grant select on tables to ismatimes_backup;
alter default privileges for role ismatimes_owner in schema public
  grant select on sequences to ismatimes_backup;

alter role ismatimes_backup set default_transaction_read_only = on;
