CREATE TYPE "public"."ad_platform" AS ENUM('google', 'meta', 'tiktok');--> statement-breakpoint
CREATE TYPE "public"."agency_role" AS ENUM('admin', 'team');--> statement-breakpoint
CREATE TYPE "public"."deal_stage" AS ENUM('prospect', 'pitched', 'onboarding', 'active', 'lost');--> statement-breakpoint
CREATE TYPE "public"."deal_tier" AS ENUM('low', 'mid', 'high');--> statement-breakpoint
CREATE TYPE "public"."member_role" AS ENUM('approver', 'viewer');--> statement-breakpoint
CREATE TYPE "public"."step_owner" AS ENUM('team', 'client');--> statement-breakpoint
CREATE TABLE "accounts" (
	"user_id" text NOT NULL,
	"type" text NOT NULL,
	"provider" text NOT NULL,
	"provider_account_id" text NOT NULL,
	"refresh_token" text,
	"access_token" text,
	"expires_at" integer,
	"token_type" text,
	"scope" text,
	"id_token" text,
	"session_state" text,
	CONSTRAINT "accounts_provider_provider_account_id_pk" PRIMARY KEY("provider","provider_account_id")
);
--> statement-breakpoint
CREATE TABLE "ad_metrics_daily" (
	"client_id" uuid NOT NULL,
	"platform" "ad_platform" NOT NULL,
	"day" date NOT NULL,
	"spend" numeric DEFAULT 0 NOT NULL,
	"impressions" integer DEFAULT 0 NOT NULL,
	"clicks" integer DEFAULT 0 NOT NULL,
	"conversions" numeric DEFAULT 0 NOT NULL,
	"conversion_value" numeric DEFAULT 0 NOT NULL,
	"active_ads" integer DEFAULT 0 NOT NULL,
	"currency" text DEFAULT 'CAD' NOT NULL,
	CONSTRAINT "ad_metrics_daily_client_id_platform_day_pk" PRIMARY KEY("client_id","platform","day")
);
--> statement-breakpoint
CREATE TABLE "analytics_daily" (
	"client_id" uuid NOT NULL,
	"day" date NOT NULL,
	"clicks" integer,
	"impressions" integer,
	"position" numeric,
	"organic_sessions" integer,
	"organic_key_events" numeric,
	"ai_visibility" numeric,
	CONSTRAINT "analytics_daily_client_id_day_pk" PRIMARY KEY("client_id","day")
);
--> statement-breakpoint
CREATE TABLE "client_members" (
	"client_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"role" "member_role" DEFAULT 'approver' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "client_members_client_id_user_id_pk" PRIMARY KEY("client_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "clients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"website" text,
	"logo_url" text,
	"active" boolean DEFAULT true NOT NULL,
	"content_types" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"seo_client_approval" boolean DEFAULT true NOT NULL,
	"marketing_client_approval" boolean DEFAULT true NOT NULL,
	"report_in_portal" boolean DEFAULT false NOT NULL,
	"leads_enabled" boolean DEFAULT false NOT NULL,
	"leads_in_portal" boolean DEFAULT false NOT NULL,
	"gsc_site" text,
	"ga4_property" text,
	"aiclicks_domain" text,
	"analytics_synced_at" timestamp with time zone,
	"analytics_error" text,
	"google_ads_customer" text,
	"meta_ad_account" text,
	"tiktok_advertiser_id" text,
	"ads_synced_at" timestamp with time zone,
	"ads_error" text,
	"drive_folder_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "clients_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "content_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"status" text DEFAULT 'planned' NOT NULL,
	"period" date,
	"title" text,
	"keyword" text,
	"publish_date" date,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "onboarding_steps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"section" text DEFAULT 'Getting started' NOT NULL,
	"title" text NOT NULL,
	"details" text,
	"owner" "step_owner" DEFAULT 'team' NOT NULL,
	"assignee_id" text,
	"due" date,
	"sort" integer DEFAULT 0 NOT NULL,
	"answer" text,
	"answered_at" timestamp with time zone,
	"done_at" timestamp with time zone,
	"done_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pipeline_deals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"website" text,
	"contact_name" text,
	"contact_email" text,
	"services" text[] DEFAULT '{}'::text[] NOT NULL,
	"tier" "deal_tier",
	"stage" "deal_stage" DEFAULT 'prospect' NOT NULL,
	"owner_id" text,
	"pitched_on" date,
	"signed_on" date,
	"onboarded_on" date,
	"lost_on" date,
	"lost_reason" text,
	"notes" text,
	"client_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"session_token" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"expires" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text,
	"email" text NOT NULL,
	"email_verified" timestamp,
	"image" text,
	"agency_role" "agency_role",
	"first_reviewer" boolean DEFAULT false NOT NULL,
	"final_reviewer" boolean DEFAULT false NOT NULL,
	"marketing_reviewer" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification_tokens" (
	"identifier" text NOT NULL,
	"token" text NOT NULL,
	"expires" timestamp NOT NULL,
	CONSTRAINT "verification_tokens_identifier_token_pk" PRIMARY KEY("identifier","token")
);
--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ad_metrics_daily" ADD CONSTRAINT "ad_metrics_daily_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analytics_daily" ADD CONSTRAINT "analytics_daily_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "client_members" ADD CONSTRAINT "client_members_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "client_members" ADD CONSTRAINT "client_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_items" ADD CONSTRAINT "content_items_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onboarding_steps" ADD CONSTRAINT "onboarding_steps_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onboarding_steps" ADD CONSTRAINT "onboarding_steps_assignee_id_users_id_fk" FOREIGN KEY ("assignee_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onboarding_steps" ADD CONSTRAINT "onboarding_steps_done_by_users_id_fk" FOREIGN KEY ("done_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pipeline_deals" ADD CONSTRAINT "pipeline_deals_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pipeline_deals" ADD CONSTRAINT "pipeline_deals_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "content_items_client" ON "content_items" USING btree ("client_id","status");--> statement-breakpoint
CREATE INDEX "onboarding_steps_client" ON "onboarding_steps" USING btree ("client_id","sort");--> statement-breakpoint
CREATE UNIQUE INDEX "pipeline_deals_client" ON "pipeline_deals" USING btree ("client_id") WHERE "pipeline_deals"."client_id" is not null;--> statement-breakpoint
CREATE INDEX "pipeline_deals_stage" ON "pipeline_deals" USING btree ("stage");