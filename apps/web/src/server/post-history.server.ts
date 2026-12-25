import "@tanstack/react-start/server-only";
import { createDb, type TradelyPostRow, tradelyPost } from "@tradely/db";
import { env } from "@tradely/env/server";
import {
	and,
	arrayContains,
	desc,
	eq,
	inArray,
	type SQL,
	sql,
} from "drizzle-orm";
import { languageOf, postIdOf, topicOf } from "./tradely-posts.server";
import {
	biasOf,
	excerpt,
	normalTicker,
	type PostFilters,
	type ToolPost,
} from "./trader-data.server";

/**
 * Posts straight from Tradely Posts in Neon, for tools that ask for a longer period than the feeds'
 * read holds, or for one search a page at a time. The feeds' readers check every row for the page;
 * these reads keep only rows with an id, a link and a date that aren't replies, and leave the
 * page's further checks to the page.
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
	const language = languageOf(row.language);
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
			language,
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
		language,
		subreddit: row.subreddit.trim().replace(/^r\//u, ""),
		score: row.likes,
		comments: row.replies,
	};
}

export type Period = { from: number; to: number };
export type PostSort = "latest" | "views";
/** The last post of a page: its views (-1 for none), its time in milliseconds and its row ID. */
export type PageKey = readonly [views: number, postedAt: number, id: string];
export type PostPage = {
	posts: ToolPost[];
	/** Every post that matches, on the first page only. */
	total: number | null;
	/** Where the next page starts, or null on the last one. */
	next: PageKey | null;
};

const neonIsStore = () =>
	Boolean(env.DATABASE_URL) && (env.TRADELY_POSTS_STORE ?? "neon") === "neon";

/** Milliseconds, as JavaScript reads the time back, so a page starts exactly after the last one. */
const postedMs = sql`date_trunc('milliseconds', ${tradelyPost.postedAt})`;
const viewsOrNone = sql`coalesce(${tradelyPost.views}, -1)`;

function matching(filters: PostFilters & Period): SQL | undefined {
	const ticker = filters.ticker ? normalTicker(filters.ticker) : null;
	const trader = filters.trader?.replace(/^[@/]|^u\//u, "").toLowerCase();
	return and(
		eq(tradelyPost.hidden, false),
		inArray(
			tradelyPost.source,
			filters.source
				? [filters.source === "x" ? "X" : "Reddit"]
				: ["X", "Reddit"],
		),
		sql`${tradelyPost.postUrl} is not null`,
		// A reply opens with the person it answers; the feeds leave it out too.
		sql`${tradelyPost.text} !~ '^\\s*@'`,
		sql`${postedMs} between ${new Date(filters.from).toISOString()}::timestamptz and ${new Date(filters.to).toISOString()}::timestamptz`,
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
		filters.languages?.length
			? sql`coalesce(split_part(lower(${tradelyPost.language}), '-', 1), 'other') in (${sql.join(
					filters.languages.map((language) => sql`${language}`),
					sql`, `,
				)})`
			: undefined,
	);
}

/**
 * Visible X and Reddit posts from the period, newest first, narrowed in the query, and whether older
 * ones were left out for being over the limit. Null when Neon isn't the store or can't be read, so
 * the caller answers from the feeds' read instead.
 */
export async function historyPosts(
	filters: PostFilters & Period,
): Promise<{ posts: ToolPost[]; cut: boolean } | null> {
	if (!neonIsStore()) return null;
	try {
		const rows = await createDb()
			.select()
			.from(tradelyPost)
			.where(matching(filters))
			.orderBy(desc(tradelyPost.postedAt))
			.limit(MAX_ROWS);
		return {
			posts: rows.flatMap((row) => toToolPost(row) ?? []),
			cut: rows.length === MAX_ROWS,
		};
	} catch (error) {
		console.error("Tradely Posts history not read from Neon", error);
		return null;
	}
}

/** One page of a search, starting after `after`. Null when Neon isn't the store or can't be read. */
export async function searchPosts(
	filters: PostFilters & Period,
	{
		sort,
		limit,
		after,
	}: { sort: PostSort; limit: number; after: PageKey | null },
): Promise<PostPage | null> {
	if (!neonIsStore()) return null;
	try {
		const db = createDb();
		const where = matching(filters);
		const time = after ? new Date(after[1]).toISOString() : "";
		const start =
			after &&
			(sort === "views"
				? sql`(${viewsOrNone}, ${postedMs}, ${tradelyPost.postId}) < (${after[0]}::bigint, ${time}::timestamptz, ${after[2]}::text)`
				: sql`(${postedMs}, ${tradelyPost.postId}) < (${time}::timestamptz, ${after[2]}::text)`);
		const [rows, total] = await Promise.all([
			db
				.select()
				.from(tradelyPost)
				.where(and(where, start ?? undefined))
				.orderBy(
					...(sort === "views" ? [desc(viewsOrNone)] : []),
					desc(postedMs),
					desc(tradelyPost.postId),
				)
				.limit(limit + 1),
			after ? null : db.$count(tradelyPost, where),
		]);
		const page = rows.slice(0, limit);
		const last = page.at(-1);
		return {
			posts: page.flatMap((row) => toToolPost(row) ?? []),
			total,
			next:
				rows.length > limit && last?.postedAt
					? [last.views ?? -1, last.postedAt.getTime(), last.postId]
					: null,
		};
	} catch (error) {
		console.error("Tradely Posts search not read from Neon", error);
		return null;
	}
}

const keyOf = (post: ToolPost): PageKey => [
	post.views ?? -1,
	Date.parse(post.postedAt),
	`${post.source}:${post.id}`,
];

/** The same page from posts already read, for when Neon can't answer. */
export function pageOf(
	posts: readonly ToolPost[],
	{
		sort,
		limit,
		after,
	}: { sort: PostSort; limit: number; after: PageKey | null },
): PostPage {
	const compare = (a: PageKey, b: PageKey) =>
		(sort === "views" ? b[0] - a[0] : 0) ||
		b[1] - a[1] ||
		(a[2] < b[2] ? 1 : a[2] > b[2] ? -1 : 0);
	const rest = posts
		.map((post) => ({ post, key: keyOf(post) }))
		.sort((a, b) => compare(a.key, b.key))
		.filter(({ key }) => !after || compare(after, key) < 0);
	const page = rest.slice(0, limit);
	return {
		posts: page.map(({ post }) => post),
		total: after ? null : posts.length,
		next: rest.length > limit ? (page.at(-1)?.key ?? null) : null,
	};
}
