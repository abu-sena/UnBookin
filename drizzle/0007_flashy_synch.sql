CREATE TYPE "public"."byok_model_category" AS ENUM('module_writing', 'mentor');--> statement-breakpoint
CREATE TABLE "byok_model_prefs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" uuid NOT NULL,
	"category" "byok_model_category" NOT NULL,
	"byok_model_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "byok_models" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"category" "byok_model_category" NOT NULL,
	"model" text NOT NULL,
	"label" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"dedupe_key" text NOT NULL,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"href" text,
	"read_at" timestamp with time zone,
	"email_status" text
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "disabled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "unbooks" ADD COLUMN "taken_down_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "notification_prefs" ADD COLUMN "email_unbook_ready" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "notification_prefs" ADD COLUMN "email_renewal" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "byok_model_prefs" ADD CONSTRAINT "byok_model_prefs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "byok_model_prefs" ADD CONSTRAINT "byok_model_prefs_byok_model_id_byok_models_id_fk" FOREIGN KEY ("byok_model_id") REFERENCES "public"."byok_models"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "byok_model_prefs_user_category_idx" ON "byok_model_prefs" USING btree ("user_id","category");--> statement-breakpoint
CREATE INDEX "byok_model_prefs_model_idx" ON "byok_model_prefs" USING btree ("byok_model_id");--> statement-breakpoint
CREATE UNIQUE INDEX "byok_models_category_model_idx" ON "byok_models" USING btree ("category","model");--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_user_kind_dedupe_idx" ON "notifications" USING btree ("user_id","kind","dedupe_key");--> statement-breakpoint
CREATE INDEX "notifications_user_read_idx" ON "notifications" USING btree ("user_id","read_at");--> statement-breakpoint
CREATE INDEX "notifications_user_created_idx" ON "notifications" USING btree ("user_id","created_at");