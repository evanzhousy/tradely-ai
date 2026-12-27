import { createDb, type TradelyPostRow, tradelyPost } from "@tradely/db";
import { and, asc, desc, eq, gte, isNotNull, sql } from "drizzle-orm";
import { z } from "zod";
import {
	compareTraders,
	type PostPicture,
	type PostTopic,
	type TraderPlatform,
	type TraderProfile,
} from "@/features/options-traders/model";
import {
	createNotionClient,
	fieldsQuery,
	rowSchema,
	SourceUnavailable,
} from "./notion.server";

/**
 * Tradely Posts: one row per public X post, Reddit post
 * or YouTube video, split by `Source`, with `Hidden` keeping a row
 * off the site. It lives in Neon (`tradely_post`); the Notion database it started in stays as a
 * backup the site can still read. Either way a read returns rows in Notion's property shape, so the
 * feeds' readers check and parse one format whichever store answered.
 */

/** Fixed ID: nothing in a request can choose a database. */
export const TRADELY_POSTS_SOURCE = "43491446-9b98-8129-8599-000b8aa70210";

/** Each property's REST type. A reader checks the ones it uses before it reads a single row. */
export const PROPERTY_TYPES = {
	Title: "title",
	Source: "select",
	"Post ID": "rich_text",
	"Post URL": "url",
	Topic: "select",
	Language: "select",
	"Posted at": "date",
	"Ingested at": "date",
	Author: "rich_text",
	"Author handle": "rich_text",
	"Avatar URL": "url",
	Text: "rich_text",
	Summary: "rich_text",
	"Comments summary": "rich_text",
	Tickers: "multi_select",
	Structure: "select",
	Bias: "select",
	Subreddit: "rich_text",
	Likes: "number",
	Replies: "number",
	Reposts: "number",
	Views: "number",
	"Metrics captured at": "date",
	"Batch date": "date",
	Hidden: "checkbox",
} as const;
export type PropertyName = keyof typeof PROPERTY_TYPES;

type NotionClient = ReturnType<typeof createNotionClient>;
type Row = z.infer<typeof rowSchema>;
type Properties = Row["properties"];

const DAY_MS = 86_400_000;

const dataSourceSchema = z.object({
	properties: z.record(z.string(), z.looseObject({ type: z.string() })),
});

/** A renamed, removed or retyped property fails the read, or every row would look unfinished. */
export function checkProperties(
	properties: Properties,
	fields: readonly PropertyName[],
) {
	for (const name of fields) {
		if (properties[name]?.type !== PROPERTY_TYPES[name]) {
			throw new SourceUnavailable("partial", "source_schema_changed");
		}
	}
}

/**
 * The first day of a window of `days` calendar days that ends on `end`'s day (UTC). Midnight is a
 * whole minute, as `Posted at` is, so the query and the page's window agree on every row.
 */
export const windowStart = (end: number, days: number) =>
	new Date(
		Math.floor(end / DAY_MS) * DAY_MS - (days - 1) * DAY_MS,
	).toISOString();

const newestSchema = z.object({ results: z.array(rowSchema).max(1) });

/**
 * Every visible row of one source in the `windowDays` that end on its newest visible post, paged to
 * the end. Ending on the newest post rather than today means a collector that stops leaves its last
 * posts up, marked as old, instead of an empty page. The schema is checked first, so a changed
 * property fails as `source_schema_changed` rather than as an empty page.
 */
export type PostsQueryOptions = {
	source: "X" | "Reddit" | "YouTube";
	windowDays: number;
	now: number;
	fields: readonly PropertyName[];
	sort: {
		property: "Posted at" | "Likes" | "Views";
		direction: "ascending" | "descending";
	};
};
/** One store's read of a feed's window: rows in Notion's property shape, and the window's first day. */
export type PostsQuery = (
	options: PostsQueryOptions,
) => Promise<{ rows: unknown[]; from: string }>;
/** A store opened for one read, which `signal` can stop. */
export type PostsStore = (signal: AbortSignal) => PostsQuery;

/** The Notion database, through the read-only integration. */
export const notionStore =
	(
		token: string,
		request: typeof fetch = fetch,
		now: () => number = Date.now,
	): PostsStore =>
	(signal) => {
		const client = createNotionClient(token, signal, request, now);
		return (options) => queryPosts(client, options);
	};

async function queryPosts(
	client: NotionClient,
	{ source, windowDays, now, fields, sort }: PostsQueryOptions,
): Promise<{ rows: unknown[]; from: string }> {
	const schema = dataSourceSchema.parse(
		await client.get(`data_sources/${TRADELY_POSTS_SOURCE}`),
	);
	checkProperties(schema.properties as Properties, fields);
	const visible = [
		{ property: "Source", select: { equals: source } },
		{ property: "Hidden", checkbox: { equals: false } },
	];
	const newest = newestSchema.parse(
		await client.post(
			`data_sources/${TRADELY_POSTS_SOURCE}/query?${fieldsQuery(["Posted at"])}`,
			{
				page_size: 1,
				filter: {
					and: [
						...visible,
						{ property: "Posted at", date: { is_not_empty: true } },
					],
				},
				sorts: [{ property: "Posted at", direction: "descending" }],
			},
		),
	);
	const newestAt = momentTime(
		newest.results[0]?.properties["Posted at"]?.date?.start,
	);
	// A post dated in the future can't pull the window past today.
	const from = windowStart(Math.min(now, newestAt ?? now), windowDays);
	const rows = await client.paginate(
		`data_sources/${TRADELY_POSTS_SOURCE}/query?${fieldsQuery(fields)}`,
		{
			page_size: 100,
			filter: {
				and: [
					...visible,
					{ property: "Posted at", date: { on_or_after: from } },
				],
			},
			sorts: [sort],
		},
	);
	return { rows, from };
}

/** `Post ID` is `x:<id>`, `reddit:<id>` or `youtube:<id>`; an unprefixed id is accepted, another source's is not. */
export function postIdOf(
	value: string,
	prefix: "x" | "reddit" | "youtube",
): string {
	const id = value.trim();
	const separator = id.indexOf(":");
	if (separator === -1) return id;
	return id.slice(0, separator) === prefix ? id.slice(separator + 1) : "";
}

/** A date-only value (`2026-11-07`) is that day's midnight UTC; anything unparseable is null. */
export function momentTime(value: string | null | undefined): number | null {
	if (!value) return null;
	const time = Date.parse(
		/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value,
	);
	return Number.isFinite(time) ? time : null;
}

/** The latest of these times as an ISO timestamp, or null when none parses. */
export function latestMoment(values: readonly (string | null | undefined)[]) {
	const times = values.flatMap((value) => {
		const time = momentTime(value);
		return time === null ? [] : [time];
	});
	return times.length > 0 ? new Date(Math.max(...times)).toISOString() : null;
}

/** A known two- or three-letter code, or `other` for Notion's "other" and for a missing value. */
export function languageOf(name: string | null | undefined): string {
	const code = name?.trim().toLowerCase().split("-")[0] ?? "";
	return /^[a-z]{2,3}$/.test(code) ? code : "other";
}

const TOPICS: Record<string, PostTopic> = {
	Technicals: "technicals",
	Fundamentals: "fundamentals",
	"Options Flow": "options_flow",
};
/** An option Notion adds later shows under All only until the site knows its label. */
export const topicOf = (name: string | null | undefined): PostTopic | null =>
	(name && TOPICS[name]) || null;

/** Rows a reader leaves out, by reason, so one bad row is logged rather than failing the feed. */
export function createSkipLog(feed: string) {
	const skipped = new Map<string, string[]>();
	return {
		skip(reason: string, postId: string) {
			const ids = skipped.get(reason) ?? [];
			ids.push(postId || "(no id)");
			skipped.set(reason, ids);
		},
		report() {
			if (skipped.size === 0) return;
			const reasons = [...skipped].map(
				([reason, ids]) =>
					`${reason} ${ids.length} (${ids.slice(0, 10).join(", ")}${ids.length > 10 ? ", …" : ""})`,
			);
			console.warn(`${feed} feed left out rows: ${reasons.join("; ")}`);
		},
	};
}

/** One visible, checked post, as far as its author's listing needs it. */
export type AuthorRow = {
	/** The post this row describes, so numbers re-read for that post later reach its author too. */
	postId: string;
	platform: TraderPlatform;
	handle: string;
	name: string;
	avatarSource: string | null;
	language: string;
	topic: PostTopic | null;
	postedAt: string;
	views: number | null;
	likes: number | null;
	/** The view the collection filed the post under, or empty. */
	bias: string;
};

/** A profile link is derived from its handle, so a typo shows up as a broken link, not a stranger's page. */
const PROFILE_URLS: Record<TraderPlatform, (handle: string) => string> = {
	"x.com": (handle) => `https://x.com/${handle}`,
	"reddit.com": (handle) => `https://www.reddit.com/user/${handle}/`,
	"youtube.com": (handle) => youtubeChannelUrl(handle) ?? "",
};
const HANDLES: Record<TraderPlatform, RegExp> = {
	"x.com": /^[a-zA-Z0-9_]{1,15}$/,
	"reddit.com": /^[a-zA-Z0-9_-]{3,20}$/,
	"youtube.com": /^(?:UC[A-Za-z0-9_-]{22}|@[A-Za-z0-9._-]{3,30})$/,
};

/**
 * A YouTube channel's page from its `Author handle`: a channel ID (`UC` and 22 characters) or an
 * `@handle`. Channel IDs are case-sensitive, so one stored lower-cased can't be linked and gets null.
 */
export function youtubeChannelUrl(handle: string): string | null {
	const value = handle.trim();
	if (/^UC[A-Za-z0-9_-]{22}$/.test(value)) {
		return `https://www.youtube.com/channel/${value}`;
	}
	if (/^@[A-Za-z0-9._-]{3,30}$/.test(value)) {
		return `https://www.youtube.com/${value}`;
	}
	return null;
}

/** An author's page on their source, or null when their handle isn't one the source accepts. */
export const profileUrl = (platform: TraderPlatform, handle: string) =>
	HANDLES[platform].test(handle) ? PROFILE_URLS[platform](handle) : null;

const metric = z.number().int().nonnegative().nullable();
const traderSchema = z.object({
	platform: z.enum(["x.com", "reddit.com", "youtube.com"]),
	handle: z.string(),
	name: z.string().trim().min(1).max(100),
	profileUrl: z.url(),
	avatar: z.string().nullable(),
	languages: z.array(z.string().regex(/^(?:[a-z]{2,3}|other)$/)).max(30),
	topics: z.array(z.enum(["technicals", "fundamentals", "options_flow"])),
	postCount: z.number().int().positive(),
	latestPostedAt: z.iso.datetime({ offset: true }),
	topViews: metric,
	topLikes: metric,
});

export const traderKey = (
	profile: Pick<TraderProfile, "platform" | "handle">,
) => `${profile.platform}:${profile.handle.toLowerCase()}`;

const maxMetric = (values: readonly (number | null)[]) =>
	values.reduce<number | null>(
		(top, value) =>
			value !== null && (top === null || value > top) ? value : top,
		null,
	);

/**
 * One listing per author, from the posts alone: there is no allowlist, so every author with a
 * visible post qualifies. The name is the latest non-empty `Author`, the avatar link the latest one.
 */
export function buildTraders(
	rows: readonly AuthorRow[],
	savedAvatar: (key: string) => string | null,
): TraderProfile[] {
	const byAuthor = new Map<string, AuthorRow[]>();
	for (const row of rows) {
		const key = traderKey(row);
		byAuthor.set(key, [...(byAuthor.get(key) ?? []), row]);
	}
	const traders: TraderProfile[] = [];
	const skipped: string[] = [];
	for (const [key, posts] of byAuthor) {
		const newest = [...posts].sort(
			(a, b) => (momentTime(b.postedAt) ?? 0) - (momentTime(a.postedAt) ?? 0),
		);
		const latest = newest[0];
		if (!latest) continue;
		const handle = latest.handle;
		if (!HANDLES[latest.platform].test(handle)) {
			skipped.push(key);
			continue;
		}
		const avatarSource = newest.find((post) => post.avatarSource)?.avatarSource;
		const parsed = traderSchema.safeParse({
			platform: latest.platform,
			handle,
			name: newest.find((post) => post.name.trim())?.name.trim() ?? handle,
			profileUrl: PROFILE_URLS[latest.platform](handle),
			avatar: savedAvatar(key),
			languages: [...new Set(posts.map((post) => post.language))].sort(),
			topics: [
				...new Set(
					posts.flatMap((post) => (post.topic === null ? [] : [post.topic])),
				),
			],
			postCount: posts.length,
			latestPostedAt: new Date(momentTime(latest.postedAt) ?? 0).toISOString(),
			topViews: maxMetric(posts.map((post) => post.views)),
			topLikes: maxMetric(posts.map((post) => post.likes)),
		});
		if (!parsed.success) {
			skipped.push(key);
			continue;
		}
		traders.push({
			...parsed.data,
			...(avatarSource ? { avatarSource } : {}),
		});
	}
	if (skipped.length > 0) {
		console.warn(
			`Options traders left out ${skipped.length} authors: ${skipped.slice(0, 10).join(", ")}`,
		);
	}
	return traders.sort(compareTraders);
}

const SORT_COLUMNS = {
	"Posted at": tradelyPost.postedAt,
	Likes: tradelyPost.likes,
	Views: tradelyPost.views,
} as const;

const words = (value: string) => [{ plain_text: value }];
const dateOf = (value: Date | string | null) =>
	value === null
		? null
		: { start: typeof value === "string" ? value : value.toISOString() };
const choice = (value: string | null) => (value ? { name: value } : null);

/** The size of the picture saved for a row, or undefined when it has none. */
export const pictureOf = (
	row: Pick<TradelyPostRow, "mediaUrl" | "mediaWidth" | "mediaHeight">,
): PostPicture | undefined =>
	row.mediaUrl && row.mediaWidth && row.mediaHeight
		? { width: row.mediaWidth, height: row.mediaHeight }
		: undefined;

/** A Neon row as Notion returns a page, every property with its Notion type. */
export function notionShape(row: TradelyPostRow) {
	return {
		object: "page" as const,
		picture: pictureOf(row),
		properties: {
			Title: { type: "title", title: words(row.title) },
			Source: { type: "select", select: choice(row.source) },
			"Post ID": { type: "rich_text", rich_text: words(row.postId) },
			"Post URL": { type: "url", url: row.postUrl },
			Topic: { type: "select", select: choice(row.topic) },
			Language: { type: "select", select: choice(row.language) },
			"Posted at": { type: "date", date: dateOf(row.postedAt) },
			"Ingested at": { type: "date", date: dateOf(row.ingestedAt) },
			Author: { type: "rich_text", rich_text: words(row.author) },
			"Author handle": {
				type: "rich_text",
				rich_text: words(row.authorHandle),
			},
			"Avatar URL": { type: "url", url: row.avatarUrl },
			Text: { type: "rich_text", rich_text: words(row.text) },
			Summary: { type: "rich_text", rich_text: words(row.summary) },
			"Comments summary": {
				type: "rich_text",
				rich_text: words(row.commentsSummary),
			},
			Tickers: {
				type: "multi_select",
				multi_select: row.tickers.map((name) => ({ name })),
			},
			Structure: { type: "select", select: choice(row.structure) },
			Bias: { type: "select", select: choice(row.bias) },
			Subreddit: { type: "rich_text", rich_text: words(row.subreddit) },
			Likes: { type: "number", number: row.likes },
			Replies: { type: "number", number: row.replies },
			Reposts: { type: "number", number: row.reposts },
			Views: { type: "number", number: row.views },
			"Metrics captured at": {
				type: "date",
				date: dateOf(row.metricsCapturedAt),
			},
			"Batch date": { type: "date", date: dateOf(row.batchDate) },
			Hidden: { type: "checkbox", checkbox: row.hidden },
		} satisfies Record<PropertyName, unknown>,
	};
}

/** The most rows one feed's read takes, as with Notion. */
const MAX_ROWS = 5_000;

/**
 * Tradely Posts in Neon. The window ends on the source's newest visible post, as with Notion, and a
 * failed query is `neon_unavailable`, so the store keeps its last good data.
 */
export const neonStore =
	(): PostsStore =>
	() =>
	async ({ source, windowDays, now, sort }) => {
		try {
			const db = createDb();
			const visible = and(
				eq(tradelyPost.source, source),
				eq(tradelyPost.hidden, false),
			);
			const [newest] = await db
				.select({ postedAt: tradelyPost.postedAt })
				.from(tradelyPost)
				.where(and(visible, isNotNull(tradelyPost.postedAt)))
				.orderBy(desc(tradelyPost.postedAt))
				.limit(1);
			const newestAt = newest?.postedAt?.getTime() ?? null;
			const from = windowStart(Math.min(now, newestAt ?? now), windowDays);
			const column = SORT_COLUMNS[sort.property];
			const rows = await db
				.select()
				.from(tradelyPost)
				.where(and(visible, gte(tradelyPost.postedAt, new Date(from))))
				.orderBy(
					sort.direction === "descending"
						? sql`${column} desc nulls last`
						: asc(column),
					asc(tradelyPost.postId),
				)
				.limit(MAX_ROWS + 1);
			if (rows.length > MAX_ROWS) {
				throw new SourceUnavailable("partial", "query_too_large");
			}
			return { rows: rows.map(notionShape), from };
		} catch (error) {
			if (error instanceof SourceUnavailable) throw error;
			console.error("Tradely Posts not read from Neon", error);
			throw new SourceUnavailable("failed", "neon_unavailable");
		}
	};
