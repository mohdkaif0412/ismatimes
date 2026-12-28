import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "newsletters" ADD COLUMN "failed_count" numeric DEFAULT 0;
  ALTER TABLE "newsletters" ADD COLUMN "paused_until" timestamp(3) with time zone;
  ALTER TABLE "newsletters" ADD COLUMN "pauses" numeric DEFAULT 0;
  ALTER TABLE "newsletters" ADD COLUMN "retries" jsonb;
  ALTER TABLE "newsletters_rels" ADD COLUMN "subscribers_id" integer;
  ALTER TABLE "newsletters_rels" ADD CONSTRAINT "newsletters_rels_subscribers_fk" FOREIGN KEY ("subscribers_id") REFERENCES "public"."subscribers"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "newsletters_rels_subscribers_id_idx" ON "newsletters_rels" USING btree ("subscribers_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "newsletters_rels" DROP CONSTRAINT "newsletters_rels_subscribers_fk";
  
  DROP INDEX "newsletters_rels_subscribers_id_idx";
  ALTER TABLE "newsletters" DROP COLUMN "failed_count";
  ALTER TABLE "newsletters" DROP COLUMN "paused_until";
  ALTER TABLE "newsletters" DROP COLUMN "pauses";
  ALTER TABLE "newsletters" DROP COLUMN "retries";
  ALTER TABLE "newsletters_rels" DROP COLUMN "subscribers_id";`)
}
