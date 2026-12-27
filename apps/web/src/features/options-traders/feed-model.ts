import type { Locale } from "@/i18n/messages";
import type {
	DirectoryListItem,
	LiveSnapshot,
	PageData,
	PostPicture,
	PostSnapshot,
	SavedPost,
	SnapshotFreshness,
} from "./model";
import {
	latestFrom,
	POST_TOPICS,
	type PostTopic,
	type TopicFilter,
} from "./model";
import type { Translation } from "./translation";

/**
 * The X page is its posts: one grid narrowed by ticker, kind of trade and the post's language.
 * Everything here is a pure function of the page's data, so the server's first HTML and the
 * browser always agree.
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
	/** The size of the post's first picture, which Tradely's own route serves; absent when it has none. */
	picture?: PostPicture;
	handle: string;
	postedAt: string;
	/** The post's opening, at most {@link PREVIEW_LENGTH} characters; the card links to X for all of it. */
	text: string;
	/** Whether {@link text} was cut; the card then loads the whole post when a reader opens it. */
	truncated: boolean;
	/** The post in the reader's language, shown before {@link text}; absent when it has none. */
	translation?: Translation;
	language: string;
	/** Fundamentals, Technicals or Options flow, as the collection filed it; null when unfiled. */
	topic: PostTopic | null;
	tickers: string[];
	kind: TradeKind | null;
	views: number | null;
	likes: number | null;
	reposts: number | null;
};

/** An X author with a visible post in the window, as the trader page's list and search use them. */
export type FeedTrader = {
	handle: string;
	name: string;
	/** Tradely's own path for the picture, or null for the initial. */
	avatar: string | null;
	/** The most views any of their visible posts in the window drew, listed here or not. */
	topViews: number | null;
};

/** A post's author as its card's byline shows them. */
export type PostAuthor = Pick<FeedTrader, "handle" | "name" | "avatar">;

export type XPage = {
	version: 1;
	digestWindow: PostSnapshot["digestWindow"];
	freshness: SnapshotFreshness;
	postsThrough: string | null;
	/** The first and last time the collector read these posts' numbers, or null with no reading. */
	metricsChecked: { from: string; to: string } | null;
	/** The 24 hours of posts the feed opens on, from the first to the newest post; null with none. */
	latest: { from: string; to: string } | null;
	/** The latest posts, newest first; older ones load from the server as a reader scrolls. */
	posts: FeedPost[];
	/** The authors of those posts, and no one else. */
	authors: PostAuthor[];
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
export const traderUrl = (trader: Pick<PostAuthor, "handle">) =>
	`https://x.com/${trader.handle}`;

/** About six lines of a card at its widest; the card links to X for the whole post. */
export const PREVIEW_LENGTH = 500;
/** X shows a post's media, not the t.co links that stand for it at the end of the text. */
const TRAILING_LINKS = /(?:\s*https:\/\/t\.co\/\w+)+\s*$/u;
// Made on first use: only the server cuts previews, and a browser without Segmenter still loads.
let graphemes: Intl.Segmenter | undefined;

/** A post's whole text as a card shows it: without the trailing t.co links that stand for its media. */
export function fullText(text: string): string {
	return text.replace(TRAILING_LINKS, "") || text;
}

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
export const byNewest = (a: FeedPost, b: FeedPost) =>
	Date.parse(b.postedAt) - Date.parse(a.postedAt) || a.id.localeCompare(b.id);

/** A saved post as a card shows it: the text cut to a preview, the kind one the chips know. */
export function toFeedPost(post: SavedPost): FeedPost {
	return {
		id: post.id,
		handle: post.handle,
		postedAt: post.postedAt,
		text: previewText(post.text),
		truncated: previewText(post.text) !== fullText(post.text),
		language: post.language,
		topic: post.topic,
		// "Other" is the source's placeholder, not a ticker a reader can look up.
		tickers: post.tickers.filter((ticker) => ticker !== "Other"),
		kind: isTradeKind(post.structure) ? post.structure : null,
		views: post.views,
		likes: post.likes,
		reposts: post.reposts,
		...(post.picture ? { picture: post.picture } : {}),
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

/**
 * The page's data from the store's X snapshot. A post shows only with its author, from the same read,
 * and the page gets only the authors its posts need, each as the byline shows them.
 */
export function toXPage(snapshot: LiveSnapshot): XPage {
	const profiles = byHandle(
		(snapshot.profiles ?? []).filter((profile) => profile.platform === "x.com"),
	);
	const from = latestFrom(snapshot.posts);
	const posts = snapshot.posts
		.filter(
			(post) =>
				profiles.has(post.handle.toLowerCase()) &&
				from !== null &&
				Date.parse(post.postedAt) >= from,
		)
		.map(toFeedPost)
		.sort(byNewest);
	const authors = [...byHandle(posts).keys()].flatMap((key) => {
		const profile = profiles.get(key);
		return profile
			? [{ handle: profile.handle, name: profile.name, avatar: profile.avatar }]
			: [];
	});
	return {
		version: 1,
		digestWindow: snapshot.digestWindow,
		freshness: snapshot.freshness,
		postsThrough: snapshot.postsThrough,
		metricsChecked: metricsRange(snapshot.posts),
		latest:
			posts.length > 0
				? {
						from: posts.reduce((a, b) => (a.postedAt < b.postedAt ? a : b))
							.postedAt,
						to: posts[0]?.postedAt ?? "",
					}
				: null,
		posts,
		authors,
	};
}

/** The languages a reader reads by default: English, and on the Chinese page Chinese too. */
export const readerLanguages = (locale: Locale): readonly string[] =>
	locale === "zh" ? ["zh", "en"] : ["en"];

export type FeedSort = "views" | "newest";
/** `language` is "default" (all the reader can read), "all", or one language code. */
export type FeedFilters = {
	topic: TopicFilter;
	ticker: string;
	kind: "all" | TradeKind;
	language: string;
	sort: FeedSort;
};
export const DEFAULT_FEED_FILTERS: FeedFilters = {
	topic: "all",
	ticker: "all",
	kind: "all",
	language: "default",
	sort: "newest",
};

/** Whether a reader can read a post: it is in a language they read, or translated into theirs. */
export const isReadable = (
	post: { language: string; translation?: Translation },
	locale: Locale,
) =>
	readerLanguages(locale).includes(post.language) ||
	post.translation?.locale === locale;

const inLanguage = (post: FeedPost, language: string, locale: Locale) =>
	language === "all" ||
	(language === "default"
		? isReadable(post, locale)
		: post.language === language);

type Facet = "topic" | "ticker" | "kind" | "language";

/** The posts every filter but `skip` lets through, so a control can count its own options. */
function narrow(
	posts: readonly FeedPost[],
	filters: FeedFilters,
	locale: Locale,
	skip?: Facet,
) {
	return posts.filter(
		(post) =>
			(skip === "topic" ||
				filters.topic === "all" ||
				post.topic === filters.topic) &&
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
	const forTopics = narrow(posts, filters, locale, "topic");
	const forTickers = narrow(posts, filters, locale, "ticker");
	const forKinds = narrow(posts, filters, locale, "kind");
	const forLanguages = narrow(posts, filters, locale, "language");
	const kinds = countValues(forKinds.flatMap((post) => post.kind ?? []));
	return {
		topics: {
			all: forTopics.length,
			values: POST_TOPICS.map((topic) => ({
				value: topic,
				count: forTopics.filter((post) => post.topic === topic).length,
			})),
		},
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
			reader: forLanguages.filter((post) => isReadable(post, locale)).length,
			values: countValues(forLanguages.map((post) => post.language)),
		},
	};
}

export const byHandle = <Author extends Pick<PostAuthor, "handle">>(
	authors: readonly Author[],
) => new Map(authors.map((author) => [author.handle.toLowerCase(), author]));

/** Posts the grid shows before a reader asks for more, and how many more each time. */
export const FEED_STEP = 20;
/** How far back "Show older posts" goes. */
export const OLDER_MAX_DAYS = 90;

/** Where the next page of older posts starts: just before this post. */
export type OlderCursor = { postedAt: string; id: string };
/** What the feed asks the server for: older posts that match its filters. */
export type OlderPostsRequest = {
	before: OlderCursor;
	topic: PostTopic | null;
	ticker: string | null;
	kind: TradeKind | null;
	/** Null for every language. */
	languages: string[] | null;
	/** The reader's language, for translations. */
	locale: Locale;
	/** Whether a post in another language belongs too when it is translated into the reader's. */
	orTranslated: boolean;
};
export type OlderPostsPage = {
	posts: FeedPost[];
	authors: PostAuthor[];
	/** Null once nothing older is left in the {@link OLDER_MAX_DAYS} days. */
	next: OlderCursor | null;
};

/** The languages a filter's choice stands for, or null for all of them. */
export function filterLanguages(
	language: string,
	locale: Locale,
): string[] | null {
	if (language === "all") return null;
	return language === "default" ? [...readerLanguages(locale)] : [language];
}

/** The structured data's list: the posts a first visit in this locale shows, in their order. */
export function firstScreenPosts(
	page: XPage,
	locale: Locale,
): DirectoryListItem[] {
	const authors = byHandle(page.authors);
	return selectFeed(page.posts, DEFAULT_FEED_FILTERS, locale)
		.slice(0, FEED_STEP)
		.flatMap((post) => {
			const author = authors.get(post.handle.toLowerCase());
			return author
				? [
						{
							name: `Post by ${author.name} (@${author.handle}), ${post.postedAt.slice(0, 10)}`,
							url: postUrl(post),
						},
					]
				: [];
		});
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
