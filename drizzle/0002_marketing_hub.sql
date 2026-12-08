CREATE TABLE "ads_current" (
	"client_id" uuid NOT NULL,
	"platform" "ad_platform" NOT NULL,
	"data" jsonb DEFAULT '{"ads":[]}'::jsonb NOT NULL,
	"synced_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ads_current_client_id_platform_pk" PRIMARY KEY("client_id","platform")
);
--> statement-breakpoint
CREATE TABLE "leads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text,
	"email" text,
	"phone" text,
	"message" text,
	"fields" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"source" text DEFAULT 'website' NOT NULL,
	"campaign" text,
	"ad_name" text,
	"status" text DEFAULT 'new' NOT NULL,
	"spam_guess" boolean DEFAULT false NOT NULL,
	"notes" text,
	"external_id" text,
	"created_by" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "report_monthly" (
	"client_id" uuid NOT NULL,
	"month" date NOT NULL,
	"source" text NOT NULL,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"synced_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "report_monthly_client_id_month_source_pk" PRIMARY KEY("client_id","month","source")
);
--> statement-breakpoint
ALTER TABLE "ad_metrics_daily" ADD COLUMN "landing_page_views" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "ad_metrics_daily" ADD COLUMN "calls" numeric DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "lead_key" text;--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "meta_page_id" text;--> statement-breakpoint
ALTER TABLE "ads_current" ADD CONSTRAINT "ads_current_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report_monthly" ADD CONSTRAINT "report_monthly_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "leads_client_time" ON "leads" USING btree ("client_id","received_at");--> statement-breakpoint
CREATE UNIQUE INDEX "leads_external" ON "leads" USING btree ("client_id","external_id") WHERE "leads"."external_id" is not null;