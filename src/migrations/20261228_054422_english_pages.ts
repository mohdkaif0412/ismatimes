import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages" ADD COLUMN "title_english" varchar;
  ALTER TABLE "pages" ADD COLUMN "body_english" jsonb;
  ALTER TABLE "pages" ADD COLUMN "seo_description_english" varchar;
  ALTER TABLE "_pages_v" ADD COLUMN "version_title_english" varchar;
  ALTER TABLE "_pages_v" ADD COLUMN "version_body_english" jsonb;
  ALTER TABLE "_pages_v" ADD COLUMN "version_seo_description_english" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages" DROP COLUMN "title_english";
  ALTER TABLE "pages" DROP COLUMN "body_english";
  ALTER TABLE "pages" DROP COLUMN "seo_description_english";
  ALTER TABLE "_pages_v" DROP COLUMN "version_title_english";
  ALTER TABLE "_pages_v" DROP COLUMN "version_body_english";
  ALTER TABLE "_pages_v" DROP COLUMN "version_seo_description_english";`)
}
