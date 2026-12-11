CREATE TABLE "strategy_briefs" (
	"client_id" uuid PRIMARY KEY NOT NULL,
	"body" text NOT NULL,
	"source_hash" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text,
	"edited_by_hand" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "strategy_briefs" ADD CONSTRAINT "strategy_briefs_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "strategy_briefs" ADD CONSTRAINT "strategy_briefs_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;