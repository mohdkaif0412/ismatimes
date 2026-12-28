import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "second_steps" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" numeric NOT NULL,
  	"secret" varchar,
  	"pending" varchar,
  	"backup_codes" jsonb,
  	"last_counter" numeric,
  	"wrong" numeric,
  	"locked_until" timestamp(3) with time zone,
  	"enabled_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "second_steps_id" integer;
  CREATE UNIQUE INDEX "second_steps_user_id_idx" ON "second_steps" USING btree ("user_id");
  CREATE INDEX "second_steps_updated_at_idx" ON "second_steps" USING btree ("updated_at");
  CREATE INDEX "second_steps_created_at_idx" ON "second_steps" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_second_steps_fk" FOREIGN KEY ("second_steps_id") REFERENCES "public"."second_steps"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_second_steps_id_idx" ON "payload_locked_documents_rels" USING btree ("second_steps_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "second_steps" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "second_steps" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_second_steps_fk";
  
  DROP INDEX "payload_locked_documents_rels_second_steps_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "second_steps_id";`)
}
