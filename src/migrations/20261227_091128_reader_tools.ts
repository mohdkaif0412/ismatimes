import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_pages_language" AS ENUM('hi', 'en');
  CREATE TYPE "public"."enum__pages_v_version_language" AS ENUM('hi', 'en');
  CREATE TYPE "public"."enum_newsletters_language" AS ENUM('hi', 'en');
  CREATE TYPE "public"."enum_newsletters_status" AS ENUM('draft', 'sending', 'sent');
  CREATE TABLE "newsletters" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"subject" varchar NOT NULL,
  	"intro" varchar,
  	"language" "enum_newsletters_language" DEFAULT 'hi' NOT NULL,
  	"send" boolean DEFAULT false,
  	"status" "enum_newsletters_status" DEFAULT 'draft',
  	"sent_count" numeric DEFAULT 0,
  	"last_subscriber" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "newsletters_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"articles_id" integer
  );
  
  DROP INDEX "subscribers_token_hash_idx";
  ALTER TABLE "pages" ADD COLUMN "language" "enum_pages_language" DEFAULT 'hi';
  ALTER TABLE "_pages_v" ADD COLUMN "version_language" "enum__pages_v_version_language" DEFAULT 'hi';
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "newsletters_id" integer;
  ALTER TABLE "newsletters_rels" ADD CONSTRAINT "newsletters_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."newsletters"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "newsletters_rels" ADD CONSTRAINT "newsletters_rels_articles_fk" FOREIGN KEY ("articles_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "newsletters_updated_at_idx" ON "newsletters" USING btree ("updated_at");
  CREATE INDEX "newsletters_created_at_idx" ON "newsletters" USING btree ("created_at");
  CREATE INDEX "newsletters_rels_order_idx" ON "newsletters_rels" USING btree ("order");
  CREATE INDEX "newsletters_rels_parent_idx" ON "newsletters_rels" USING btree ("parent_id");
  CREATE INDEX "newsletters_rels_path_idx" ON "newsletters_rels" USING btree ("path");
  CREATE INDEX "newsletters_rels_articles_id_idx" ON "newsletters_rels" USING btree ("articles_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_newsletters_fk" FOREIGN KEY ("newsletters_id") REFERENCES "public"."newsletters"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_newsletters_id_idx" ON "payload_locked_documents_rels" USING btree ("newsletters_id");
  ALTER TABLE "subscribers" DROP COLUMN "token_hash";`)

  // Three tables that the newsroom screens never touch: the search list and the view counts.
  await db.execute(sql`
  CREATE EXTENSION IF NOT EXISTS pg_trgm;
  CREATE TABLE "article_search" (
    "article_id" integer PRIMARY KEY REFERENCES "articles"("id") ON DELETE CASCADE,
    "headline" text NOT NULL,
    "document" tsvector NOT NULL,
    "indexed_at" timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX "article_search_document_idx" ON "article_search" USING gin ("document");
  CREATE INDEX "article_search_headline_idx" ON "article_search" USING gin ("headline" gin_trgm_ops);
  CREATE TABLE "article_views" (
    "article_id" integer NOT NULL REFERENCES "articles"("id") ON DELETE CASCADE,
    "day" date NOT NULL,
    "views" integer NOT NULL,
    PRIMARY KEY ("article_id", "day")
  );
  CREATE INDEX "article_views_day_idx" ON "article_views" ("day");
  CREATE TABLE "site_views" (
    "day" date NOT NULL,
    "kind" text NOT NULL,
    "name" text NOT NULL,
    "views" integer NOT NULL,
    PRIMARY KEY ("day", "kind", "name")
  );`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`DROP TABLE "article_search", "article_views", "site_views";`)
  await db.execute(sql`
   ALTER TABLE "newsletters" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "newsletters_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "newsletters" CASCADE;
  DROP TABLE "newsletters_rels" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_newsletters_fk";
  
  DROP INDEX "payload_locked_documents_rels_newsletters_id_idx";
  ALTER TABLE "subscribers" ADD COLUMN "token_hash" varchar;
  CREATE INDEX "subscribers_token_hash_idx" ON "subscribers" USING btree ("token_hash");
  ALTER TABLE "pages" DROP COLUMN "language";
  ALTER TABLE "_pages_v" DROP COLUMN "version_language";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "newsletters_id";
  DROP TYPE "public"."enum_pages_language";
  DROP TYPE "public"."enum__pages_v_version_language";
  DROP TYPE "public"."enum_newsletters_language";
  DROP TYPE "public"."enum_newsletters_status";`)
}
