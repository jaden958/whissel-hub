CREATE TYPE "public"."task_status" AS ENUM('todo', 'doing', 'done');--> statement-breakpoint
CREATE TABLE "approvals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"item_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"user_id" text,
	"decision" text NOT NULL,
	"comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "comments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"item_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"user_id" text,
	"author" text,
	"body" text NOT NULL,
	"internal" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "page_metrics" (
	"client_id" uuid NOT NULL,
	"page_key" text NOT NULL,
	"page" text NOT NULL,
	"clicks" integer DEFAULT 0 NOT NULL,
	"impressions" integer DEFAULT 0 NOT NULL,
	"position" numeric,
	"period_start" date,
	"period_end" date,
	CONSTRAINT "page_metrics_client_id_page_key_pk" PRIMARY KEY("client_id","page_key")
);
--> statement-breakpoint
CREATE TABLE "qa_checklists" (
	"kind" text PRIMARY KEY NOT NULL,
	"items" text[] NOT NULL
);
--> statement-breakpoint
CREATE TABLE "qa_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"item_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"reviewer_id" text,
	"stage" text NOT NULL,
	"passed" boolean NOT NULL,
	"checklist" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "status_log" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "status_log_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"item_id" uuid NOT NULL,
	"from_status" text,
	"to_status" text NOT NULL,
	"from_published_at" timestamp with time zone,
	"from_publish_date" date,
	"from_live_url" text,
	"by_user" text,
	"via" text,
	"undone" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "strategy_comments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"section_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"author_id" text,
	"author_name" text,
	"from_team" boolean DEFAULT false NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	"resolved_by" text
);
--> statement-breakpoint
CREATE TABLE "strategy_revisions" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "strategy_revisions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"section_id" uuid NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"saved_at" timestamp with time zone DEFAULT now() NOT NULL,
	"saved_by" text
);
--> statement-breakpoint
CREATE TABLE "strategy_sections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"title" text NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"client_visible" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text
);
--> statement-breakpoint
CREATE TABLE "tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"notes" text,
	"status" "task_status" DEFAULT 'todo' NOT NULL,
	"client_id" uuid,
	"item_id" uuid,
	"assignee_id" text,
	"due" date,
	"created_by" text,
	"done_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "content_items" ADD COLUMN "slot" integer;--> statement-breakpoint
ALTER TABLE "content_items" ADD COLUMN "category" text;--> statement-breakpoint
ALTER TABLE "content_items" ADD COLUMN "body" text;--> statement-breakpoint
ALTER TABLE "content_items" ADD COLUMN "cta" text;--> statement-breakpoint
ALTER TABLE "content_items" ADD COLUMN "content" text;--> statement-breakpoint
ALTER TABLE "content_items" ADD COLUMN "meta_title" text;--> statement-breakpoint
ALTER TABLE "content_items" ADD COLUMN "meta_description" text;--> statement-breakpoint
ALTER TABLE "content_items" ADD COLUMN "url_slug" text;--> statement-breakpoint
ALTER TABLE "content_items" ADD COLUMN "linked_url" text;--> statement-breakpoint
ALTER TABLE "content_items" ADD COLUMN "doc_url" text;--> statement-breakpoint
ALTER TABLE "content_items" ADD COLUMN "live_url" text;--> statement-breakpoint
ALTER TABLE "content_items" ADD COLUMN "refresh_status" text;--> statement-breakpoint
ALTER TABLE "content_items" ADD COLUMN "index_status" text DEFAULT 'unknown' NOT NULL;--> statement-breakpoint
ALTER TABLE "content_items" ADD COLUMN "created_by" text;--> statement-breakpoint
ALTER TABLE "content_items" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "approvals" ADD CONSTRAINT "approvals_item_id_content_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."content_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approvals" ADD CONSTRAINT "approvals_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approvals" ADD CONSTRAINT "approvals_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_item_id_content_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."content_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_metrics" ADD CONSTRAINT "page_metrics_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "qa_reviews" ADD CONSTRAINT "qa_reviews_item_id_content_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."content_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "qa_reviews" ADD CONSTRAINT "qa_reviews_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "qa_reviews" ADD CONSTRAINT "qa_reviews_reviewer_id_users_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "status_log" ADD CONSTRAINT "status_log_item_id_content_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."content_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "status_log" ADD CONSTRAINT "status_log_by_user_users_id_fk" FOREIGN KEY ("by_user") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "strategy_comments" ADD CONSTRAINT "strategy_comments_section_id_strategy_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."strategy_sections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "strategy_comments" ADD CONSTRAINT "strategy_comments_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "strategy_comments" ADD CONSTRAINT "strategy_comments_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "strategy_comments" ADD CONSTRAINT "strategy_comments_resolved_by_users_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "strategy_revisions" ADD CONSTRAINT "strategy_revisions_section_id_strategy_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."strategy_sections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "strategy_revisions" ADD CONSTRAINT "strategy_revisions_saved_by_users_id_fk" FOREIGN KEY ("saved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "strategy_sections" ADD CONSTRAINT "strategy_sections_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "strategy_sections" ADD CONSTRAINT "strategy_sections_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_item_id_content_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."content_items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assignee_id_users_id_fk" FOREIGN KEY ("assignee_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "approvals_item" ON "approvals" USING btree ("item_id");--> statement-breakpoint
CREATE INDEX "comments_item" ON "comments" USING btree ("item_id");--> statement-breakpoint
CREATE INDEX "qa_reviews_item" ON "qa_reviews" USING btree ("item_id");--> statement-breakpoint
CREATE INDEX "status_log_item" ON "status_log" USING btree ("item_id","id");--> statement-breakpoint
CREATE INDEX "strategy_comments_section" ON "strategy_comments" USING btree ("section_id");--> statement-breakpoint
CREATE INDEX "strategy_sections_client" ON "strategy_sections" USING btree ("client_id","position");--> statement-breakpoint
CREATE INDEX "tasks_status" ON "tasks" USING btree ("status");--> statement-breakpoint
CREATE INDEX "tasks_client" ON "tasks" USING btree ("client_id");--> statement-breakpoint
ALTER TABLE "content_items" ADD CONSTRAINT "content_items_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "content_items_status" ON "content_items" USING btree ("status");--> statement-breakpoint
CREATE INDEX "content_items_period" ON "content_items" USING btree ("client_id","period");
--> statement-breakpoint
-- the QA checklist for each content type (edit here, or in the database)
INSERT INTO "qa_checklists" ("kind", "items") VALUES
  ('blog', ARRAY['Target keyword in the title, H1 and first paragraph', 'Meta title under 60 characters and a meta description', 'Headings structured (one H1, logical H2/H3s)', 'Internal links to relevant service and location pages', 'Image added with descriptive alt text', 'Facts checked: prices, hours, ages, addresses', 'Brand voice and a clear call to action', 'Original content: plagiarism check passed']),
  ('location', ARRAY['Area name in the title, H1 and opening paragraph', 'Content is unique, not copied from another location page', 'Distance and directions to the nearest venue are accurate', 'LocalBusiness schema included', 'Internal links to the main location page and booking', 'Clear call to action']),
  ('experience', ARRAY['Target keyword in the title, H1 and opening paragraph', 'Content matches the occasion and audience', 'Facts checked: packages, ages, group sizes', 'Internal links to booking and related pages', 'Image added with descriptive alt text', 'Clear call to action']),
  ('gbp', ARRAY['Under 1,500 characters', 'Correct location named', 'Linked page loads and is the right page', 'Button (CTA) set', 'Image attached', 'No expired offers or outdated prices']),
  ('service', ARRAY['Service keyword in the title, H1 and opening paragraph', 'Explains who it''s for, what''s included and why this business', 'Facts checked: prices, areas served, guarantees', 'Internal links to related services, locations and contact', 'Image added with descriptive alt text', 'Service schema / FAQ where it fits', 'Clear call to action']),
  ('industry', ARRAY['Industry keyword in the title, H1 and opening paragraph', 'Speaks to that industry''s problems, not generic copy', 'Content is unique, not copied from another industry page', 'Internal links to the matching services and contact', 'Image added with descriptive alt text', 'Clear call to action']),
  ('benefit', ARRAY['Condition or benefit keyword in the title, H1 and opening paragraph', 'Claims are accurate and not overstated', 'Internal links to the matching services and booking', 'Image added with descriptive alt text', 'Clear call to action']),
  ('product', ARRAY['Product name and keyword in the title, H1 and opening paragraph', 'Specs checked: sizes, materials, codes', 'Unique description, not the manufacturer''s copy', 'Product schema included', 'Image added with descriptive alt text', 'Links to the collection and related products']),
  ('collection', ARRAY['Collection keyword in the title, H1 and intro', 'Intro copy is unique and useful above the products', 'Links to the main products and related collections', 'Meta title under 60 characters and a meta description', 'Clear call to action']),
  ('rental', ARRAY['Rental keyword in the title, H1 and opening paragraph', 'Who it''s for and what''s included is clear', 'Facts checked: rates, minimum stays, amenities', 'Internal links to listings and booking', 'Image added with descriptive alt text', 'Clear call to action']),
  ('owner', ARRAY['Owner or buyer keyword in the title, H1 and opening paragraph', 'Process, fees and next steps are accurate', 'Internal links to related owner/buyer pages and contact', 'Image added with descriptive alt text', 'Clear call to action']),
  ('area', ARRAY['Area name in the title, H1 and opening paragraph', 'Content is unique, not copied from another area page', 'Local details are accurate', 'Internal links to the main location and booking pages', 'Image added with descriptive alt text', 'Clear call to action']),
  ('ad', ARRAY['Headline and text within the platform''s limits', 'Offer, prices and dates checked', 'Matches the landing page (same offer, same wording)', 'Landing page link works and has tracking (UTM)', 'Creative attached in the right sizes', 'Button (CTA) set', 'No claims the platform will reject (before/after, health, superlatives)']),
  ('landing', ARRAY['One clear offer and call to action above the fold', 'Headline matches the ads that point here', 'Form or booking button works', 'Facts checked: prices, dates, terms', 'Tracking in place (pixel / GA4 event)', 'Images added with descriptive alt text', 'Loads fast and reads well on mobile']),
  ('video', ARRAY['Script approved and on brand', 'Hook in the first 3 seconds', 'Captions added and spelled correctly', 'Right size for the platform (9:16, 1:1, 16:9)', 'Logo and call to action at the end', 'Music and footage licensed', 'File link works']),
  ('graphic', ARRAY['Right size for where it''s going', 'Brand colours, fonts and logo used correctly', 'Text spelled correctly and readable on mobile', 'Offer, prices and dates checked', 'Exported at full quality', 'File link works'])
ON CONFLICT ("kind") DO NOTHING;
