import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "articles" ADD COLUMN "video_id" varchar;
  ALTER TABLE "_articles_v" ADD COLUMN "version_video_id" varchar;
  CREATE INDEX "articles_video_id_idx" ON "articles" USING btree ("video_id");
  CREATE INDEX "_articles_v_version_version_video_id_idx" ON "_articles_v" USING btree ("version_video_id");
  -- Stories that are already here: find their first YouTube video.
  UPDATE "articles" SET "video_id" = substring(
    jsonb_path_query_first("body", '$.root.children[*].fields ? (@.blockType == "embed" && @.url like_regex "youtube[.]com/watch").url') #>> '{}'
    from 'v=([A-Za-z0-9_-]{11})$');
  UPDATE "_articles_v" SET "version_video_id" = substring(
    jsonb_path_query_first("version_body", '$.root.children[*].fields ? (@.blockType == "embed" && @.url like_regex "youtube[.]com/watch").url') #>> '{}'
    from 'v=([A-Za-z0-9_-]{11})$');
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "articles_video_id_idx";
  DROP INDEX "_articles_v_version_version_video_id_idx";
  ALTER TABLE "articles" DROP COLUMN "video_id";
  ALTER TABLE "_articles_v" DROP COLUMN "version_video_id";`)
}
