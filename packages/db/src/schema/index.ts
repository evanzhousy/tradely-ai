import { sql } from "drizzle-orm";
import {
	bigint,
	boolean,
	date,
	index,
	integer,
	jsonb,
	pgTable,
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
	freeGranted: integer("free_granted").notNull(),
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
