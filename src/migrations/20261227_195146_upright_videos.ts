import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "articles" ADD COLUMN "video_upright" boolean;
  ALTER TABLE "_articles_v" ADD COLUMN "version_video_upright" boolean;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "articles" DROP COLUMN "video_upright";
  ALTER TABLE "_articles_v" DROP COLUMN "version_video_upright";`)
}
