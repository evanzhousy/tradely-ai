CREATE TABLE "tradely_post_translation" (
	"post_id" text NOT NULL,
	"locale" text NOT NULL,
	"text" text NOT NULL,
	"source_hash" text NOT NULL,
	"model" text NOT NULL,
	"translated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tradely_post_translation_post_id_locale_pk" PRIMARY KEY("post_id","locale")
);
