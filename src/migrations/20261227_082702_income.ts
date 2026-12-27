import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_ads_place" AS ENUM('home_top', 'home_side', 'home_middle', 'section_middle', 'article_top', 'article_middle', 'article_side', 'article_end');
  ALTER TYPE "public"."enum_ad_slots_placement" ADD VALUE 'home_top' BEFORE 'home_middle';
  ALTER TYPE "public"."enum_ad_slots_placement" ADD VALUE 'home_side' BEFORE 'home_middle';
  ALTER TYPE "public"."enum_ad_slots_placement" ADD VALUE 'article_top' BEFORE 'article_middle';
  ALTER TYPE "public"."enum_ad_slots_placement" ADD VALUE 'article_side' BEFORE 'article_end';
  ALTER TYPE "public"."enum_homepage_blocks_kind" ADD VALUE 'sponsored' BEFORE 'most_read';
  ALTER TYPE "public"."enum__homepage_v_version_blocks_kind" ADD VALUE 'sponsored' BEFORE 'most_read';
  CREATE TABLE "ads" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"advertiser" varchar NOT NULL,
  	"place" "enum_ads_place" NOT NULL,
  	"image_id" integer NOT NULL,
  	"phone_image_id" integer,
  	"link" varchar,
  	"starts_at" timestamp(3) with time zone NOT NULL,
  	"ends_at" timestamp(3) with time zone NOT NULL,
  	"active" boolean DEFAULT true,
  	"note" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "reader_support" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT false,
  	"upi_id" varchar,
  	"payee_name" varchar DEFAULT 'ISMA TIMES',
  	"link" varchar,
  	"text" varchar,
  	"text_english" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "ads_id" integer;
  ALTER TABLE "ads" ADD CONSTRAINT "ads_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ads" ADD CONSTRAINT "ads_phone_image_id_media_id_fk" FOREIGN KEY ("phone_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "ads_place_idx" ON "ads" USING btree ("place");
  CREATE INDEX "ads_image_idx" ON "ads" USING btree ("image_id");
  CREATE INDEX "ads_phone_image_idx" ON "ads" USING btree ("phone_image_id");
  CREATE INDEX "ads_updated_at_idx" ON "ads" USING btree ("updated_at");
  CREATE INDEX "ads_created_at_idx" ON "ads" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_ads_fk" FOREIGN KEY ("ads_id") REFERENCES "public"."ads"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_ads_id_idx" ON "payload_locked_documents_rels" USING btree ("ads_id");
  ALTER TABLE "ad_slots" DROP COLUMN "height";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ads" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "reader_support" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "ads" CASCADE;
  DROP TABLE "reader_support" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_ads_fk";
  
  ALTER TABLE "ad_slots" ALTER COLUMN "placement" SET DATA TYPE text;
  DROP TYPE "public"."enum_ad_slots_placement";
  CREATE TYPE "public"."enum_ad_slots_placement" AS ENUM('home_middle', 'section_middle', 'article_middle', 'article_end');
  ALTER TABLE "ad_slots" ALTER COLUMN "placement" SET DATA TYPE "public"."enum_ad_slots_placement" USING "placement"::"public"."enum_ad_slots_placement";
  ALTER TABLE "homepage_blocks" ALTER COLUMN "kind" SET DATA TYPE text;
  DROP TYPE "public"."enum_homepage_blocks_kind";
  CREATE TYPE "public"."enum_homepage_blocks_kind" AS ENUM('latest', 'section', 'ground_reports', 'opinion', 'videos', 'most_read', 'sign_up');
  ALTER TABLE "homepage_blocks" ALTER COLUMN "kind" SET DATA TYPE "public"."enum_homepage_blocks_kind" USING "kind"::"public"."enum_homepage_blocks_kind";
  ALTER TABLE "_homepage_v_version_blocks" ALTER COLUMN "kind" SET DATA TYPE text;
  DROP TYPE "public"."enum__homepage_v_version_blocks_kind";
  CREATE TYPE "public"."enum__homepage_v_version_blocks_kind" AS ENUM('latest', 'section', 'ground_reports', 'opinion', 'videos', 'most_read', 'sign_up');
  ALTER TABLE "_homepage_v_version_blocks" ALTER COLUMN "kind" SET DATA TYPE "public"."enum__homepage_v_version_blocks_kind" USING "kind"::"public"."enum__homepage_v_version_blocks_kind";
  DROP INDEX "payload_locked_documents_rels_ads_id_idx";
  ALTER TABLE "ad_slots" ADD COLUMN "height" numeric DEFAULT 280 NOT NULL;
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "ads_id";
  DROP TYPE "public"."enum_ads_place";`)
}
