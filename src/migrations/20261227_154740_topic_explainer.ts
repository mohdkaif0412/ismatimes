import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "topics" ADD COLUMN "main_explainer_id" integer;
  ALTER TABLE "topics" ADD CONSTRAINT "topics_main_explainer_id_articles_id_fk" FOREIGN KEY ("main_explainer_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "topics_main_explainer_idx" ON "topics" USING btree ("main_explainer_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "topics" DROP CONSTRAINT "topics_main_explainer_id_articles_id_fk";
  
  DROP INDEX "topics_main_explainer_idx";
  ALTER TABLE "topics" DROP COLUMN "main_explainer_id";`)
}
