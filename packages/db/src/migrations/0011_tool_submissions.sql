CREATE TABLE "tool_submission" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"email" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"slug" text,
	"name" text NOT NULL,
	"url" text NOT NULL,
	"category" text NOT NULL,
	"summary" text NOT NULL,
	"detail" text NOT NULL,
	"options" text NOT NULL,
	"timing" text NOT NULL,
	"mcp" text NOT NULL,
	"api" text NOT NULL,
	"free_plan" boolean NOT NULL,
	"price" text NOT NULL,
	"relationship" text NOT NULL,
	"reviewer_note" text DEFAULT '' NOT NULL,
	"stripe_checkout_session_id" text,
	"stripe_payment_intent_id" text,
	"paid_at" timestamp with time zone,
	"refunded_at" timestamp with time zone,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_at" timestamp with time zone,
	CONSTRAINT "tool_submission_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE INDEX "tool_submission_status_idx" ON "tool_submission" USING btree ("status","submitted_at");--> statement-breakpoint
CREATE INDEX "tool_submission_user_idx" ON "tool_submission" USING btree ("user_id");