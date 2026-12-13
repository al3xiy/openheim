CREATE TABLE "progress_ticks" (
	"id" text PRIMARY KEY NOT NULL,
	"local_date" text NOT NULL,
	"kind" text NOT NULL,
	"ref_id" text NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "kenya_fit" integer DEFAULT 3 NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "global_potential" integer DEFAULT 3 NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "market_notes" text;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "passcode_hash" text;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "passcode_salt" text;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "passcode_recovery_hash" text;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "passcode_updated_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "progress_ticks_day_ref" ON "progress_ticks" USING btree ("local_date","kind","ref_id");--> statement-breakpoint
CREATE INDEX "progress_ticks_day" ON "progress_ticks" USING btree ("local_date");