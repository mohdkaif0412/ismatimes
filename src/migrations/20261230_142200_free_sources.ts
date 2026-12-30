import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "site_settings" ALTER COLUMN "un_news_drafts" SET DEFAULT false;
  -- Their website refuses programs like ours. An admin can switch it on again.
  UPDATE "site_settings" SET "un_news_drafts" = false;
  ALTER TABLE "articles" ADD COLUMN "permission_by" varchar;
  ALTER TABLE "articles" ADD COLUMN "permission_date" timestamp(3) with time zone;
  ALTER TABLE "articles" ADD COLUMN "origin" varchar;
  ALTER TABLE "articles" ADD COLUMN "original" jsonb;
  ALTER TABLE "_articles_v" ADD COLUMN "version_permission_by" varchar;
  ALTER TABLE "_articles_v" ADD COLUMN "version_permission_date" timestamp(3) with time zone;
  ALTER TABLE "_articles_v" ADD COLUMN "version_origin" varchar;
  ALTER TABLE "_articles_v" ADD COLUMN "version_original" jsonb;
  ALTER TABLE "site_settings" ADD COLUMN "global_voices_drafts" boolean DEFAULT true;
  ALTER TABLE "site_settings" ADD COLUMN "mongabay_india_drafts" boolean DEFAULT true;
  ALTER TABLE "site_settings" ADD COLUMN "mongabay_hindi_drafts" boolean DEFAULT true;
  ALTER TABLE "site_settings" ADD COLUMN "rbi_drafts" boolean DEFAULT false;
  CREATE INDEX "articles_origin_idx" ON "articles" USING btree ("origin");
  CREATE INDEX "_articles_v_version_version_origin_idx" ON "_articles_v" USING btree ("version_origin");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "articles_origin_idx";
  DROP INDEX "_articles_v_version_version_origin_idx";
  ALTER TABLE "site_settings" ALTER COLUMN "un_news_drafts" SET DEFAULT true;
  ALTER TABLE "articles" DROP COLUMN "permission_by";
  ALTER TABLE "articles" DROP COLUMN "permission_date";
  ALTER TABLE "articles" DROP COLUMN "origin";
  ALTER TABLE "articles" DROP COLUMN "original";
  ALTER TABLE "_articles_v" DROP COLUMN "version_permission_by";
  ALTER TABLE "_articles_v" DROP COLUMN "version_permission_date";
  ALTER TABLE "_articles_v" DROP COLUMN "version_origin";
  ALTER TABLE "_articles_v" DROP COLUMN "version_original";
  ALTER TABLE "site_settings" DROP COLUMN "global_voices_drafts";
  ALTER TABLE "site_settings" DROP COLUMN "mongabay_india_drafts";
  ALTER TABLE "site_settings" DROP COLUMN "mongabay_hindi_drafts";
  ALTER TABLE "site_settings" DROP COLUMN "rbi_drafts";`)
}
