ALTER TABLE "content_items" ADD COLUMN "imported_at" timestamp with time zone;--> statement-breakpoint
UPDATE "content_items" SET "imported_at" = "updated_at" WHERE "import_key" IS NOT NULL;
