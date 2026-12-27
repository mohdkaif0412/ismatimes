import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_articles_label" ADD VALUE 'exclusive' BEFORE 'ground_report';
  ALTER TYPE "public"."enum__articles_v_version_label" ADD VALUE 'exclusive' BEFORE 'ground_report';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "articles" ALTER COLUMN "label" SET DATA TYPE text;
  DROP TYPE "public"."enum_articles_label";
  CREATE TYPE "public"."enum_articles_label" AS ENUM('news', 'ground_report', 'explainer', 'opinion', 'press_release', 'sponsored', 'live');
  ALTER TABLE "articles" ALTER COLUMN "label" SET DATA TYPE "public"."enum_articles_label" USING "label"::"public"."enum_articles_label";
  ALTER TABLE "_articles_v" ALTER COLUMN "version_label" SET DATA TYPE text;
  DROP TYPE "public"."enum__articles_v_version_label";
  CREATE TYPE "public"."enum__articles_v_version_label" AS ENUM('news', 'ground_report', 'explainer', 'opinion', 'press_release', 'sponsored', 'live');
  ALTER TABLE "_articles_v" ALTER COLUMN "version_label" SET DATA TYPE "public"."enum__articles_v_version_label" USING "version_label"::"public"."enum__articles_v_version_label";`)
}
