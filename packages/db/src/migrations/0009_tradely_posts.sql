CREATE TABLE IF NOT EXISTS "tradely_post" (
	"post_id" text PRIMARY KEY NOT NULL,
	"source" text NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"post_url" text,
	"topic" text,
	"language" text,
	"posted_at" timestamp with time zone,
	"ingested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"author" text DEFAULT '' NOT NULL,
	"author_handle" text DEFAULT '' NOT NULL,
	"avatar_url" text,
	"text" text DEFAULT '' NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"comments_summary" text DEFAULT '' NOT NULL,
	"tickers" text[] DEFAULT '{}'::text[] NOT NULL,
	"structure" text,
	"bias" text,
	"subreddit" text DEFAULT '' NOT NULL,
	"likes" integer,
	"replies" integer,
	"reposts" integer,
	"views" bigint,
	"metrics_captured_at" timestamp with time zone,
	"batch_date" date,
	"hidden" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tradely_post_source_posted_idx" ON "tradely_post" USING btree ("source","posted_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tradely_post_tickers_idx" ON "tradely_post" USING gin ("tickers");