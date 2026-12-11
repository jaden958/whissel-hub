CREATE TABLE "content_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"item_id" uuid NOT NULL,
	"image_id" uuid NOT NULL,
	"alt_text" text,
	"featured" boolean DEFAULT false NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "image_tags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"name" text NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "library_image_tags" (
	"image_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	CONSTRAINT "library_image_tags_image_id_tag_id_pk" PRIMARY KEY("image_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "library_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"file_name" text NOT NULL,
	"preview_name" text NOT NULL,
	"original_name" text,
	"width" integer,
	"height" integer,
	"size_bytes" integer,
	"alt_text" text,
	"description" text,
	"from_client" boolean DEFAULT false NOT NULL,
	"uploaded_by" text,
	"drive_file_id" text,
	"drive_name" text,
	"drive_url" text,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "photos_synced_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "photos_sync_error" text;--> statement-breakpoint
ALTER TABLE "content_images" ADD CONSTRAINT "content_images_item_id_content_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."content_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_images" ADD CONSTRAINT "content_images_image_id_library_images_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."library_images"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "image_tags" ADD CONSTRAINT "image_tags_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_image_tags" ADD CONSTRAINT "library_image_tags_image_id_library_images_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."library_images"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_image_tags" ADD CONSTRAINT "library_image_tags_tag_id_image_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."image_tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_images" ADD CONSTRAINT "library_images_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_images" ADD CONSTRAINT "library_images_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "content_images_pair" ON "content_images" USING btree ("item_id","image_id");--> statement-breakpoint
CREATE INDEX "content_images_image" ON "content_images" USING btree ("image_id");--> statement-breakpoint
CREATE UNIQUE INDEX "content_images_featured" ON "content_images" USING btree ("item_id") WHERE "content_images"."featured";--> statement-breakpoint
CREATE UNIQUE INDEX "image_tags_name" ON "image_tags" USING btree ("client_id",lower("name"));--> statement-breakpoint
CREATE INDEX "library_image_tags_tag" ON "library_image_tags" USING btree ("tag_id");--> statement-breakpoint
CREATE INDEX "library_images_client" ON "library_images" USING btree ("client_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "library_images_drive" ON "library_images" USING btree ("client_id","drive_file_id") WHERE "library_images"."drive_file_id" is not null;