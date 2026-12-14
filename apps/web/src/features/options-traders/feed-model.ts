import type { QuotedTweet, Tweet } from "react-tweet/api";

import type { Locale } from "@/i18n/messages";
import type {
	DirectoryListItem,
	LiveSnapshot,
	PageData,
	PostSnapshot,
	SavedPost,
	SnapshotFreshness,
} from "./model";

/**
 * The X page leads with posts: one feed narrowed by ticker, kind of trade and the post's language,
 * beside the traders who drew the most views in it. Everything here is a pure function of the
 * page's data, so the server's first HTML and the browser always agree.
 */

/** The kinds of trade the collection files a post under (its Structure), in the order the chips show. */
export const TRADE_KINDS = [
	"Flow",
	"IV",
	"0DTE",
	"Spread",
	"Call",
	"Put",
] as const;
export type TradeKind = (typeof TRADE_KINDS)[number];

export const isTradeKind = (value: string): value is TradeKind =>
	(TRADE_KINDS as readonly string[]).includes(value);

/** A post as a card shows it: no field the page doesn't show, and the text cut to a preview. */
export type FeedPost = {
	id: string;
	handle: string;
	postedAt: string;
	/** The post's opening, at most {@link PREVIEW_LENGTH} characters; the card links to X for all of it. */
	text: string;
	language: string;
	tickers: string[];
	kind: TradeKind | null;
	views: number | null;
	likes: number | null;
	reposts: number | null;
};

/**
 * X's data for an embed without X's own counts, so the only numbers on the page are the
 * collector's, each with the date it read them. No react-tweet part Tradely draws reads these.
 */
export type EmbedTweet = Omit<
	Tweet,
	| "favorite_count"
	| "conversation_count"
	| "news_action_type"
	| "parent"
	| "quoted_tweet"
> & {
	quoted_tweet?: Omit<
		QuotedTweet,
		"reply_count" | "retweet_count" | "favorite_count"
	>;
};

/** X also sends an edited post's counts from before the edit, outside react-tweet's types. */
type WithEditCounts<T> = T & { previous_counts?: unknown };

export function withoutCounts(tweet: Tweet): EmbedTweet {
	const {
		favorite_count: _likes,
		conversation_count: _replies,
		news_action_type: _action,
		previous_counts: _edited,
		// The post a reply answers: no part shown reads it, and it carries that post's counts.
		parent: _parent,
		quoted_tweet,
		...rest
	} = tweet as WithEditCounts<Tweet>;
	if (!quoted_tweet) return rest;
	const {
		reply_count: _quotedReplies,
		retweet_count: _quotedReposts,
		favorite_count: _quotedLikes,
		previous_counts: _quotedEdited,
		...quoted
	} = quoted_tweet as WithEditCounts<QuotedTweet>;
	return { ...rest, quoted_tweet: quoted };
}

/** Every X author with a visible post in the window, for the search and each card's byline. */
export type FeedTrader = {
	handle: string;
	name: string;
	/** Tradely's own path for the picture, or null for the initial. */
	avatar: string | null;
	/** The most views any of their visible posts in the window drew, listed here or not. */
	topViews: number | null;
};

export type XPage = {
	version: 1;
	digestWindow: PostSnapshot["digestWindow"];
	freshness: SnapshotFreshness;
	postsThrough: string | null;
	/** The first and last time the collector read these posts' numbers, or null with no reading. */
	metricsChecked: { from: string; to: string } | null;
	/** Most viewed first. */
	posts: FeedPost[];
	traders: FeedTrader[];
	/** X's own data for the most-viewed posts, keyed by post id, without X's counts. */
	embeds: Record<string, EmbedTweet>;
};

/**
 * What the X page's loader sends: the page's own projection of the store's snapshot, so the first
 * HTML carries only what the page shows, the structured data's list for the reader's language, and
 * how many traders the trader page lists, for the link to it.
 */
export type XPageData = PageData<
	XPage,
	{ listItems: DirectoryListItem[]; listedTraders: number }
>;

export const postUrl = (post: Pick<FeedPost, "handle" | "id">) =>
	`https://x.com/${post.handle}/status/${post.id}`;
export const traderUrl = (trader: Pick<FeedTrader, "handle">) =>
	`https://x.com/${trader.handle}`;

/** About six lines of a card at its widest; the twelve embeds show the whole post. */
export const PREVIEW_LENGTH = 500;
/** X shows a post's media, not the t.co links that stand for it at the end of the text. */
const TRAILING_LINKS = /(?:\s*https:\/\/t\.co\/\w+)+\s*$/u;
// Made on first use: only the server cuts previews, and a browser without Segmenter still loads.
let graphemes: Intl.Segmenter | undefined;

export function previewText(text: string): string {
	const trimmed = text.replace(TRAILING_LINKS, "") || text;
	if (trimmed.length <= PREVIEW_LENGTH) return trimmed;
	let preview = "";
	let count = 0;
	graphemes ??= new Intl.Segmenter("en", { granularity: "grapheme" });
	for (const { segment } of graphemes.segment(trimmed)) {
		if (count === PREVIEW_LENGTH) return `${preview.trimEnd()}…`;
		preview += segment;
		count += 1;
	}
	return preview;
}

export const byViews = (a: FeedPost, b: FeedPost) =>
	(b.views ?? -1) - (a.views ?? -1) || a.id.localeCompare(b.id);
const byNewest = (a: FeedPost, b: FeedPost) =>
	Date.parse(b.postedAt) - Date.parse(a.postedAt) || a.id.localeCompare(b.id);

/** A saved post as a card shows it: the text cut to a preview, the kind one the chips know. */
export function toFeedPost(post: SavedPost): FeedPost {
	return {
		id: post.id,
		handle: post.handle,
		postedAt: post.postedAt,
		text: previewText(post.text),
		language: post.language,
		// "Other" is the source's placeholder, not a ticker a reader can look up.
		tickers: post.tickers.filter((ticker) => ticker !== "Other"),
		kind: isTradeKind(post.structure) ? post.structure : null,
		views: post.views,
		likes: post.likes,
		reposts: post.reposts,
	};
}

/** The first and last time the collector read these posts' numbers, or null with no reading. */
export function metricsRange(
	posts: readonly Pick<SavedPost, "metricsCapturedAt">[],
): { from: string; to: string } | null {
	const readings = posts.flatMap((post) =>
		post.metricsCapturedAt ? [Date.parse(post.metricsCapturedAt)] : [],
	);
	return readings.length > 0
		? {
				from: new Date(Math.min(...readings)).toISOString(),
				to: new Date(Math.max(...readings)).toISOString(),
			}
		: null;
}

/** The page's data from the store's X snapshot. A post shows only with its author, from the same read. */
export function toXPage(snapshot: LiveSnapshot): XPage {
	const traders = (snapshot.profiles ?? [])
		.filter((profile) => profile.platform === "x.com")
		.map(({ handle, name, avatar, topViews }) => ({
			handle,
			name,
			avatar,
			topViews,
		}));
	const known = new Set(traders.map((trader) => trader.handle.toLowerCase()));
	const posts = snapshot.posts
		.filter((post) => known.has(post.handle.toLowerCase()))
		.map(toFeedPost)
		.sort(byViews);
	return {
		version: 1,
		digestWindow: snapshot.digestWindow,
		freshness: snapshot.freshness,
		postsThrough: snapshot.postsThrough,
		metricsChecked: metricsRange(snapshot.posts),
		posts,
		traders,
		embeds: Object.fromEntries(
			Object.entries(snapshot.embeds ?? {}).map(([id, tweet]) => [
				id,
				withoutCounts(tweet),
			]),
		),
	};
}

/** The languages a reader reads by default: English, and on the Chinese page Chinese too. */
export const readerLanguages = (locale: Locale): readonly string[] =>
	locale === "zh" ? ["zh", "en"] : ["en"];

export type FeedSort = "views" | "newest";
/** `language` is "default" (the reader's languages), "all", or one language code. */
export type FeedFilters = {
	ticker: string;
	kind: "all" | TradeKind;
	language: string;
	sort: FeedSort;
};
export const DEFAULT_FEED_FILTERS: FeedFilters = {
	ticker: "all",
	kind: "all",
	language: "default",
	sort: "views",
};

const inLanguage = (post: FeedPost, language: string, locale: Locale) =>
	language === "all" ||
	(language === "default"
		? readerLanguages(locale).includes(post.language)
		: post.language === language);

type Facet = "ticker" | "kind" | "language";

/** The posts every filter but `skip` lets through, so a control can count its own options. */
function narrow(
	posts: readonly FeedPost[],
	filters: FeedFilters,
	locale: Locale,
	skip?: Facet,
) {
	return posts.filter(
		(post) =>
			(skip === "language" || inLanguage(post, filters.language, locale)) &&
			(skip === "ticker" ||
				filters.ticker === "all" ||
				post.tickers.includes(filters.ticker)) &&
			(skip === "kind" || filters.kind === "all" || post.kind === filters.kind),
	);
}

export function selectFeed(
	posts: readonly FeedPost[],
	filters: FeedFilters,
	locale: Locale,
): FeedPost[] {
	return narrow(posts, filters, locale).sort(
		filters.sort === "newest" ? byNewest : byViews,
	);
}

export function countValues(values: Iterable<string>) {
	const counts = new Map<string, number>();
	for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
	return [...counts]
		.map(([value, count]) => ({ value, count }))
		.sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

/** Each control's options with the posts each would show, the other filters applied. */
export function feedFacets(
	posts: readonly FeedPost[],
	filters: FeedFilters,
	locale: Locale,
) {
	const forTickers = narrow(posts, filters, locale, "ticker");
	const forKinds = narrow(posts, filters, locale, "kind");
	const forLanguages = narrow(posts, filters, locale, "language");
	const kinds = countValues(forKinds.flatMap((post) => post.kind ?? []));
	return {
		tickers: {
			all: forTickers.length,
			values: countValues(forTickers.flatMap((post) => post.tickers)),
		},
		kinds: {
			all: forKinds.length,
			values: TRADE_KINDS.map((kind) => ({
				value: kind,
				count: kinds.find((item) => item.value === kind)?.count ?? 0,
			})),
		},
		languages: {
			all: forLanguages.length,
			reader: forLanguages.filter((post) =>
				readerLanguages(locale).includes(post.language),
			).length,
			values: countValues(forLanguages.map((post) => post.language)),
		},
	};
}

/** How many traders the rail lists, and the first screen's structured data names. */
export const TOP_TRADERS = 8;

export type TopTrader = FeedTrader & {
	/** Their most-viewed post among the posts shown. */
	best: FeedPost;
	/** What their posts here are about, most often first. */
	tickers: string[];
	/** The kind of trade they post about most here, if any. */
	kind: TradeKind | null;
};

/** The traders whose best post among `posts` drew the most views. Views measure attention, not accuracy. */
export function topTraders(
	posts: readonly FeedPost[],
	traders: ReadonlyMap<string, FeedTrader>,
	limit = TOP_TRADERS,
): TopTrader[] {
	const byAuthor = new Map<string, FeedPost[]>();
	for (const post of posts) {
		if (post.views === null) continue;
		const key = post.handle.toLowerCase();
		byAuthor.set(key, [...(byAuthor.get(key) ?? []), post]);
	}
	return [...byAuthor]
		.flatMap(([key, authored]) => {
			const trader = traders.get(key);
			const best = [...authored].sort(byViews)[0];
			if (!trader || !best) return [];
			const tickers = countValues(authored.flatMap((post) => post.tickers))
				.slice(0, 2)
				.map(({ value }) => value);
			const kind = countValues(authored.flatMap((post) => post.kind ?? []))[0];
			return [
				{
					...trader,
					best,
					tickers,
					kind: kind && isTradeKind(kind.value) ? kind.value : null,
				},
			];
		})
		.sort(
			(a, b) =>
				(b.best.views ?? 0) - (a.best.views ?? 0) ||
				a.handle.localeCompare(b.handle),
		)
		.slice(0, limit);
}

export const tradersByHandle = (traders: readonly FeedTrader[]) =>
	new Map(traders.map((trader) => [trader.handle.toLowerCase(), trader]));

/** The structured data's list: the traders the rail shows on a first visit in this locale. */
export function firstScreenTraders(
	page: XPage,
	locale: Locale,
): DirectoryListItem[] {
	return topTraders(
		selectFeed(page.posts, DEFAULT_FEED_FILTERS, locale),
		tradersByHandle(page.traders),
	).map((trader) => ({
		name: `${trader.name} (@${trader.handle})`,
		url: traderUrl(trader),
	}));
}

/** Matching traders for the search, most viewed first; the text is matched on name and handle. */
export function searchTraders<Trader extends FeedTrader>(
	traders: readonly Trader[],
	query: string,
): Trader[] {
	const needle = query.trim().toLowerCase().replace(/^@/, "");
	if (!needle) return [];
	return traders
		.filter(
			(trader) =>
				trader.handle.toLowerCase().includes(needle) ||
				trader.name.toLowerCase().includes(needle),
		)
		.sort(
			(a, b) =>
				(b.topViews ?? -1) - (a.topViews ?? -1) ||
				a.handle.localeCompare(b.handle),
		);
}
