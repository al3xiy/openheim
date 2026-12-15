ALTER TABLE "settings" ALTER COLUMN "daily_search_budget" SET DEFAULT 60;--> statement-breakpoint
ALTER TABLE "action_items" ADD COLUMN "dossier" jsonb;--> statement-breakpoint
ALTER TABLE "findings" ADD COLUMN "kenya_angle" text;--> statement-breakpoint
ALTER TABLE "findings" ADD COLUMN "global_overlap" text;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "mode" text DEFAULT 'DAILY' NOT NULL;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "seed_query" text;--> statement-breakpoint
UPDATE "settings" SET "daily_search_budget" = 60 WHERE "daily_search_budget" = 20;
