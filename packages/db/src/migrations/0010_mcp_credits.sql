CREATE TABLE "mcp_credit_account" (
	"user_id" text PRIMARY KEY NOT NULL,
	"free_granted" integer NOT NULL,
	"free_used" integer DEFAULT 0 NOT NULL,
	"pro_month" text,
	"pro_used" integer DEFAULT 0 NOT NULL,
	"pro_until" timestamp with time zone,
	"pro_checked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
