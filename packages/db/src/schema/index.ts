import { sql } from "drizzle-orm";
import {
	bigint,
	boolean,
	date,
	index,
	integer,
	jsonb,
	pgTable,
	primaryKey,
	text,
	timestamp,
} from "drizzle-orm/pg-core";

export type AccessOverrides = {
	features?: string[];
	expiresAt?: string | null;
	reason?: string;
};

export const appUser = pgTable("app_user", {
	userId: text("user_id").primaryKey(),
	stripeCustomerId: text("stripe_customer_id").unique(),
	stripeCoursePassCheckoutSessionId: text(
		"stripe_course_pass_checkout_session_id",
	).unique(),
	coursePassGrantedAt: timestamp("course_pass_granted_at", {
		withTimezone: true,
	}),
	coursePassRevokedAt: timestamp("course_pass_revoked_at", {
		withTimezone: true,
	}),
	accessOverrides: jsonb("access_overrides").$type<AccessOverrides>(),
	createdAt: timestamp("created_at", { withTimezone: true })
		.defaultNow()
		.notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true })
		.defaultNow()
		.notNull(),
});

export type AppUser = typeof appUser.$inferSelect;

/**
 * One row per account that has used the connector's trader data or opened its plan: the credits it
 * was given and has used. It holds counts only, never what was asked. `proUntil` caches what Stripe
 * last said about the subscription, so most requests don't wait for Stripe.
 */
export const mcpCreditAccount = pgTable("mcp_credit_account", {
	userId: text("user_id").primaryKey(),
	/** Free credits the account gets each month. */
	freeGranted: integer("free_granted").notNull(),
	/** The month `freeUsed` counts, such as `2026-12`. */
	freeMonth: text("free_month"),
	freeUsed: integer("free_used").notNull().default(0),
	/** The month `proUsed` counts, such as `2026-12`. */
	proMonth: text("pro_month"),
	proUsed: integer("pro_used").notNull().default(0),
	proUntil: timestamp("pro_until", { withTimezone: true }),
	proCheckedAt: timestamp("pro_checked_at", { withTimezone: true }),
	createdAt: timestamp("created_at", { withTimezone: true })
		.defaultNow()
		.notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true })
		.defaultNow()
		.notNull(),
});

export type McpCreditAccount = typeof mcpCreditAccount.$inferSelect;

/**
 * Tradely Posts: one row per public post that a collector found, the only store the site reads.
 * Collectors upsert by `post_id` (`x:<id>`, `reddit:<id>`, `youtube:<id>`); `hidden` keeps a row off
 * the site. Columns mirror the Notion database it replaced, which stays as a read-only backup.
 */
export const tradelyPost = pgTable(
	"tradely_post",
	{
		postId: text("post_id").primaryKey(),
		/** `X`, `Reddit` or `YouTube`. */
		source: text("source").notNull(),
		title: text("title").notNull().default(""),
		postUrl: text("post_url"),
		/** `Fundamentals`, `Technicals` or `Options Flow`. */
		topic: text("topic"),
		language: text("language"),
		postedAt: timestamp("posted_at", { withTimezone: true }),
		ingestedAt: timestamp("ingested_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		author: text("author").notNull().default(""),
		authorHandle: text("author_handle").notNull().default(""),
		avatarUrl: text("avatar_url"),
		/** The source's own link to the post's first picture, with its size; X and Reddit only. */
		mediaUrl: text("media_url"),
		mediaWidth: integer("media_width"),
		mediaHeight: integer("media_height"),
		/** Full text for X only; Reddit and YouTube keep it empty on purpose. */
		text: text("text").notNull().default(""),
		summary: text("summary").notNull().default(""),
		commentsSummary: text("comments_summary").notNull().default(""),
		tickers: text("tickers").array().notNull().default(sql`'{}'::text[]`),
		structure: text("structure"),
		/** `Bullish`, `Bearish`, `Neutral` or `Mixed`. */
		bias: text("bias"),
		subreddit: text("subreddit").notNull().default(""),
		likes: integer("likes"),
		replies: integer("replies"),
		reposts: integer("reposts"),
		views: bigint("views", { mode: "number" }),
		metricsCapturedAt: timestamp("metrics_captured_at", { withTimezone: true }),
		batchDate: date("batch_date"),
		hidden: boolean("hidden").notNull().default(false),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		index("tradely_post_source_posted_idx").on(table.source, table.postedAt),
		index("tradely_post_tickers_idx").using("gin", table.tickers),
	],
);

export type TradelyPostRow = typeof tradelyPost.$inferSelect;

/**
 * A post in a language Tradely is read in, for readers who don't read the original: an X post's whole
 * text, or a Reddit post's or video's title. `sourceHash` is the md5 of what was translated, so a post
 * whose words changed is translated again. An empty `text` means a try gave nothing worth showing.
 */
export const tradelyPostTranslation = pgTable(
	"tradely_post_translation",
	{
		postId: text("post_id").notNull(),
		/** `en` or `zh`: the site's languages. */
		locale: text("locale").notNull(),
		text: text("text").notNull(),
		sourceHash: text("source_hash").notNull(),
		model: text("model").notNull(),
		translatedAt: timestamp("translated_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [primaryKey({ columns: [table.postId, table.locale] })],
);

/**
 * Tools that people sent to the directory at /tools. An approved row is a live listing, so it holds
 * the listing's own text. `email` is how the reviewer reaches the sender; it is never shown publicly.
 * Stripe is the truth for a paid review: `paidAt` records what a Checkout Session said.
 */
export const toolSubmission = pgTable(
	"tool_submission",
	{
		id: text("id").primaryKey(),
		userId: text("user_id").notNull(),
		email: text("email").notNull(),
		/** `pending`, `approved`, `rejected` or `removed`. */
		status: text("status").notNull().default("pending"),
		/** The listing's address, given when it is approved. */
		slug: text("slug").unique(),
		name: text("name").notNull(),
		url: text("url").notNull(),
		category: text("category").notNull(),
		summary: text("summary").notNull(),
		detail: text("detail").notNull(),
		options: text("options").notNull(),
		timing: text("timing").notNull(),
		mcp: text("mcp").notNull(),
		api: text("api").notNull(),
		freePlan: boolean("free_plan").notNull(),
		price: text("price").notNull(),
		/** `maker` or `user`: what the sender said they are to the tool. */
		relationship: text("relationship").notNull(),
		reviewerNote: text("reviewer_note").notNull().default(""),
		stripeCheckoutSessionId: text("stripe_checkout_session_id"),
		stripePaymentIntentId: text("stripe_payment_intent_id"),
		paidAt: timestamp("paid_at", { withTimezone: true }),
		refundedAt: timestamp("refunded_at", { withTimezone: true }),
		submittedAt: timestamp("submitted_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
	},
	(table) => [
		index("tool_submission_status_idx").on(table.status, table.submittedAt),
		index("tool_submission_user_idx").on(table.userId),
	],
);

export type ToolSubmissionRow = typeof toolSubmission.$inferSelect;
