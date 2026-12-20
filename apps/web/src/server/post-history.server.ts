import "@tanstack/react-start/server-only";
import { createDb, type TradelyPostRow, tradelyPost } from "@tradely/db";
import { env } from "@tradely/env/server";
import { and, arrayContains, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { postIdOf, topicOf } from "./tradely-posts.server";
import {
	biasOf,
	excerpt,
	normalTicker,
	type PostFilters,
	type ToolPost,
} from "./trader-data.server";

/**
 * Posts older than the feeds' read, straight from Tradely Posts in Neon, for a tool that asks for a
 * longer period. The feeds' readers check every row for the page; this read keeps only rows with
 * an id, a link and a date, and leaves the page's further checks to the page.
 */

/** The most posts one history query returns. */
const MAX_ROWS = 5_000;

const TOPIC_NAMES = {
	fundamentals: "Fundamentals",
	technicals: "Technicals",
	options_flow: "Options Flow",
} as const;

const tickersOf = (values: readonly string[]) =>
	[...new Set(values.map(normalTicker))].filter(
		(ticker) => ticker && ticker !== "OTHER",
	);

function toToolPost(row: TradelyPostRow): ToolPost | null {
	if (!row.postUrl || !row.postedAt) return null;
	const postedAt = row.postedAt.toISOString();
	const topic = topicOf(row.topic);
	if (row.source === "X") {
		const id = postIdOf(row.postId, "x");
		const handle = row.authorHandle.trim().replace(/^@/u, "");
		if (!id || !handle) return null;
		return {
			source: "x",
			id,
			url: row.postUrl,
			author: handle,
			authorUrl: `https://x.com/${handle}`,
			postedAt,
			topic,
			tickers: tickersOf(row.tickers),
			bias: biasOf(row.bias),
			structure: row.structure,
			excerpt: excerpt(row.text || row.title),
			views: row.views,
			likes: row.likes,
		};
	}
	const id = postIdOf(row.postId, "reddit");
	const author = (row.authorHandle || row.author).trim().replace(/^u\//u, "");
	if (!id || !author) return null;
	return {
		source: "reddit",
		id,
		url: row.postUrl,
		author,
		authorUrl: `https://www.reddit.com/user/${author}`,
		postedAt,
		topic,
		tickers: tickersOf(row.tickers),
		bias: null,
		structure: row.structure,
		excerpt: excerpt(row.title),
		subreddit: row.subreddit.trim().replace(/^r\//u, ""),
		score: row.likes,
		comments: row.replies,
	};
}

/**
 * Visible X and Reddit posts from the last `days` days, newest first, narrowed in the query. Null
 * when Neon isn't the store or can't be read, so the caller answers from the feeds' read instead.
 */
export async function historyPosts(
	filters: PostFilters & { days: number },
	now = Date.now(),
): Promise<ToolPost[] | null> {
	const neon =
		env.DATABASE_URL && (env.TRADELY_POSTS_STORE ?? "neon") === "neon";
	if (!neon) return null;
	try {
		const ticker = filters.ticker ? normalTicker(filters.ticker) : null;
		const trader = filters.trader?.replace(/^[@/]|^u\//u, "").toLowerCase();
		const rows = await createDb()
			.select()
			.from(tradelyPost)
			.where(
				and(
					eq(tradelyPost.hidden, false),
					inArray(
						tradelyPost.source,
						filters.source
							? [filters.source === "x" ? "X" : "Reddit"]
							: ["X", "Reddit"],
					),
					gte(tradelyPost.postedAt, new Date(now - filters.days * 86_400_000)),
					// Collectors write tickers as they appear, with or without `$`.
					ticker
						? sql`(${arrayContains(tradelyPost.tickers, [ticker])} or ${arrayContains(tradelyPost.tickers, [`$${ticker}`])})`
						: undefined,
					filters.topic
						? eq(tradelyPost.topic, TOPIC_NAMES[filters.topic])
						: undefined,
					filters.bias
						? sql`lower(${tradelyPost.bias}) = ${filters.bias}`
						: undefined,
					trader
						? sql`lower(regexp_replace(${tradelyPost.authorHandle}, '^(@|u/)', '')) = ${trader}`
						: undefined,
				),
			)
			.orderBy(desc(tradelyPost.postedAt))
			.limit(MAX_ROWS);
		return rows.flatMap((row) => toToolPost(row) ?? []);
	} catch (error) {
		console.error("Tradely Posts history not read from Neon", error);
		return null;
	}
}
