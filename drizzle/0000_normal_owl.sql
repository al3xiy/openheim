CREATE TYPE "public"."event_level" AS ENUM('INFO', 'SUCCESS', 'EMPTY', 'WARN', 'FAIL');--> statement-breakpoint
CREATE TYPE "public"."goal_kind" AS ENUM('SHORT', 'LONG');--> statement-breakpoint
CREATE TYPE "public"."horizon" AS ENUM('TODAY', 'WEEK', 'MONTH', 'QUARTER', 'YEAR');--> statement-breakpoint
CREATE TYPE "public"."item_status" AS ENUM('SUGGESTED', 'ACCEPTED', 'IN_PROGRESS', 'DONE', 'DISMISSED');--> statement-breakpoint
CREATE TYPE "public"."item_type" AS ENUM('ACTION', 'RECOMMENDATION', 'RESEARCH', 'PLAN', 'TECH', 'PROJECT');--> statement-breakpoint
CREATE TYPE "public"."plan_status" AS ENUM('DRAFT', 'ACTIVE', 'EXECUTED', 'ABANDONED');--> statement-breakpoint
CREATE TYPE "public"."product_stage" AS ENUM('IDEA', 'VALIDATING', 'BUILDING', 'LAUNCHED', 'PAYING');--> statement-breakpoint
CREATE TYPE "public"."ring" AS ENUM('ADOPT', 'TRIAL', 'ASSESS', 'HOLD');--> statement-breakpoint
CREATE TYPE "public"."run_status" AS ENUM('QUEUED', 'RUNNING', 'READY', 'SENDING', 'SENT', 'FAILED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."run_trigger" AS ENUM('ACTIVATION', 'MANUAL', 'TIMED', 'SCHEDULE', 'CATCHUP');--> statement-breakpoint
CREATE TABLE "achievements" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"detail" text,
	"points" integer DEFAULT 1 NOT NULL,
	"category" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "action_items" (
	"id" text PRIMARY KEY NOT NULL,
	"report_id" text,
	"type" "item_type" NOT NULL,
	"title" text NOT NULL,
	"detail" text NOT NULL,
	"horizon" "horizon" DEFAULT 'WEEK' NOT NULL,
	"ring" "ring",
	"impact" integer DEFAULT 3 NOT NULL,
	"effort" integer DEFAULT 3 NOT NULL,
	"source_urls" text[] DEFAULT '{}'::text[] NOT NULL,
	"status" "item_status" DEFAULT 'SUGGESTED' NOT NULL,
	"outcome_note" text,
	"completed_at" timestamp with time zone,
	"plan_id" text,
	"product_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "articles" (
	"id" text PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"title" text NOT NULL,
	"source" text NOT NULL,
	"author" text,
	"published_at" timestamp with time zone,
	"excerpt" text NOT NULL,
	"content_hash" text NOT NULL,
	"engagement" jsonb,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "articles_url_unique" UNIQUE("url")
);
--> statement-breakpoint
CREATE TABLE "daily_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"local_date" text NOT NULL,
	"hours_learned" real DEFAULT 0 NOT NULL,
	"hours_built" real DEFAULT 0 NOT NULL,
	"shipped" boolean DEFAULT false NOT NULL,
	"note" text,
	CONSTRAINT "daily_logs_local_date_unique" UNIQUE("local_date")
);
--> statement-breakpoint
CREATE TABLE "findings" (
	"id" text PRIMARY KEY NOT NULL,
	"run_id" text NOT NULL,
	"article_id" text NOT NULL,
	"topic" text NOT NULL,
	"entities" text[] DEFAULT '{}'::text[] NOT NULL,
	"summary" text NOT NULL,
	"why_it_matters" text NOT NULL,
	"sentiment" real NOT NULL,
	"hype" real NOT NULL,
	"importance" integer NOT NULL,
	"confidence" integer NOT NULL,
	"kind" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "goals" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"kind" "goal_kind" NOT NULL,
	"target_date" timestamp with time zone,
	"metric_label" text,
	"target" real,
	"current" real DEFAULT 0 NOT NULL,
	"progress_history" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"done" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "model_usage" (
	"id" text PRIMARY KEY NOT NULL,
	"model" text NOT NULL,
	"day" text NOT NULL,
	"requests" integer DEFAULT 0 NOT NULL,
	"tokens_in" integer DEFAULT 0 NOT NULL,
	"tokens_out" integer DEFAULT 0 NOT NULL,
	"rate_limited" integer DEFAULT 0 NOT NULL,
	"failures" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plan_steps" (
	"id" text PRIMARY KEY NOT NULL,
	"plan_id" text NOT NULL,
	"order" integer NOT NULL,
	"text" text NOT NULL,
	"done" boolean DEFAULT false NOT NULL,
	"done_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "plans" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"objective" text NOT NULL,
	"horizon" "horizon" NOT NULL,
	"status" "plan_status" DEFAULT 'DRAFT' NOT NULL,
	"retrospective" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"executed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"pitch" text NOT NULL,
	"customer" text,
	"stage" "product_stage" DEFAULT 'IDEA' NOT NULL,
	"mrr_usd" real DEFAULT 0 NOT NULL,
	"notes" text,
	"stage_history" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "report_feedback" (
	"id" text PRIMARY KEY NOT NULL,
	"report_id" text NOT NULL,
	"usefulness" integer NOT NULL,
	"acted_on" boolean DEFAULT false NOT NULL,
	"note" text,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "report_feedback_report_id_unique" UNIQUE("report_id")
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" text PRIMARY KEY NOT NULL,
	"number" integer GENERATED ALWAYS AS IDENTITY (sequence name "reports_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"local_date" text NOT NULL,
	"headline" text NOT NULL,
	"json" jsonb NOT NULL,
	"html" text NOT NULL,
	"text" text NOT NULL,
	"email_status" text DEFAULT 'NOT_SENT' NOT NULL,
	"resend_id" text,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reports_number_unique" UNIQUE("number")
);
--> statement-breakpoint
CREATE TABLE "run_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"run_id" text NOT NULL,
	"seq" integer NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"stage" text NOT NULL,
	"kind" text NOT NULL,
	"level" "event_level" NOT NULL,
	"message" text NOT NULL,
	"meta" jsonb
);
--> statement-breakpoint
CREATE TABLE "runs" (
	"id" text PRIMARY KEY NOT NULL,
	"trigger" "run_trigger" NOT NULL,
	"status" "run_status" DEFAULT 'QUEUED' NOT NULL,
	"slot_key" text,
	"send_requested" boolean DEFAULT false NOT NULL,
	"send_at" timestamp with time zone,
	"hold_until_send_at" boolean DEFAULT false NOT NULL,
	"cursor" jsonb,
	"locked_until" timestamp with time zone,
	"stats" jsonb,
	"error" text,
	"next_seq" integer DEFAULT 1 NOT NULL,
	"report_id" text,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	CONSTRAINT "runs_slot_key_unique" UNIQUE("slot_key"),
	CONSTRAINT "runs_report_id_unique" UNIQUE("report_id")
);
--> statement-breakpoint
CREATE TABLE "search_usage" (
	"id" text PRIMARY KEY NOT NULL,
	"provider" text NOT NULL,
	"period" text NOT NULL,
	"count" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"active" boolean DEFAULT false NOT NULL,
	"run_on_activate" boolean DEFAULT true NOT NULL,
	"timezone" text DEFAULT 'Africa/Nairobi' NOT NULL,
	"delivery_times" text[] DEFAULT ARRAY['07:00']::text[] NOT NULL,
	"lead_minutes" integer DEFAULT 25 NOT NULL,
	"hold_until_delivery_time" boolean DEFAULT true NOT NULL,
	"recipient_email" text,
	"sender_label" text DEFAULT 'Openheim' NOT NULL,
	"profile_context" jsonb NOT NULL,
	"model_chain" jsonb NOT NULL,
	"daily_search_budget" integer DEFAULT 20 NOT NULL,
	"max_articles_per_report" integer DEFAULT 30 NOT NULL,
	"max_test_runs_per_day" integer DEFAULT 10 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "skill_ratings" (
	"id" text PRIMARY KEY NOT NULL,
	"skill_id" text NOT NULL,
	"level" integer NOT NULL,
	"note" text,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "skills" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"group" text NOT NULL,
	CONSTRAINT "skills_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "source_feeds" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"url" text,
	"config" jsonb,
	"enabled" boolean DEFAULT true NOT NULL,
	"last_status" text,
	"last_checked_at" timestamp with time zone,
	"fail_streak" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "topics" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"queries" text[] DEFAULT '{}'::text[] NOT NULL,
	"weight" integer DEFAULT 3 NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	CONSTRAINT "topics_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "watch_entities" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"aliases" text[] DEFAULT '{}'::text[] NOT NULL,
	"handles" jsonb,
	"weight" integer DEFAULT 3 NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	CONSTRAINT "watch_entities_name_unique" UNIQUE("name")
);
--> statement-breakpoint
ALTER TABLE "action_items" ADD CONSTRAINT "action_items_report_id_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."reports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "action_items" ADD CONSTRAINT "action_items_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "action_items" ADD CONSTRAINT "action_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "findings" ADD CONSTRAINT "findings_run_id_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "findings" ADD CONSTRAINT "findings_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_steps" ADD CONSTRAINT "plan_steps_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report_feedback" ADD CONSTRAINT "report_feedback_report_id_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."reports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "run_events" ADD CONSTRAINT "run_events_run_id_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "runs" ADD CONSTRAINT "runs_report_id_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."reports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skill_ratings" ADD CONSTRAINT "skill_ratings_skill_id_skills_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skills"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "action_items_type_status" ON "action_items" USING btree ("type","status");--> statement-breakpoint
CREATE INDEX "findings_run" ON "findings" USING btree ("run_id");--> statement-breakpoint
CREATE UNIQUE INDEX "model_usage_model_day" ON "model_usage" USING btree ("model","day");--> statement-breakpoint
CREATE UNIQUE INDEX "run_events_run_seq" ON "run_events" USING btree ("run_id","seq");--> statement-breakpoint
CREATE UNIQUE INDEX "search_usage_provider_period" ON "search_usage" USING btree ("provider","period");