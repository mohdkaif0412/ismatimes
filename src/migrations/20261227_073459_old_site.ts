import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "old_site" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"old_path" varchar,
  	"article_id" integer,
  	"media_id" integer,
  	"source_hash" varchar,
  	"saved_hash" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "old_site_id" integer;
  ALTER TABLE "old_site" ADD CONSTRAINT "old_site_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "old_site" ADD CONSTRAINT "old_site_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE UNIQUE INDEX "old_site_key_idx" ON "old_site" USING btree ("key");
  CREATE INDEX "old_site_old_path_idx" ON "old_site" USING btree ("old_path");
  CREATE INDEX "old_site_article_idx" ON "old_site" USING btree ("article_id");
  CREATE INDEX "old_site_media_idx" ON "old_site" USING btree ("media_id");
  CREATE INDEX "old_site_updated_at_idx" ON "old_site" USING btree ("updated_at");
  CREATE INDEX "old_site_created_at_idx" ON "old_site" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_old_site_fk" FOREIGN KEY ("old_site_id") REFERENCES "public"."old_site"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_old_site_id_idx" ON "payload_locked_documents_rels" USING btree ("old_site_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "old_site" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "old_site" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_old_site_fk";
  
  DROP INDEX "payload_locked_documents_rels_old_site_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "old_site_id";`)
}
