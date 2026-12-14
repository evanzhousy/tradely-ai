import {
	countValues,
	type FeedPost,
	type FeedTrader,
	isTradeKind,
	metricsRange,
	searchTraders,
	TRADE_KINDS,
	type TradeKind,
	traderUrl,
	type XPage,
} from "./feed-model";
import type {
	DirectoryListItem,
	LiveSnapshot,
	PageData,
	SavedPost,
	TraderProfile,
} from "./model";

/**
 * The trader page lists the X accounts that posted often enough in the window to read as someone to
 * follow, each summed up from their own posts in the same read as the X page. Everything here is a
 * pure function of the page's data, so the server's first HTML and the browser always agree.
 */

/** A trader is listed after this many visible X posts in the window: the page's one rule. */
export const MIN_TRADER_POSTS = 3;
/** Traders the list shows before a reader asks for more; the structured data names the first ones. */
export const TRADER_STEP = 20;
/** Posts an opened trader shows before a reader asks for more, and how many more each time. */
export const TRADER_POSTS_STEP = 5;
/** Tickers a trader's summary names. */
const TRADER_TICKERS = 3;

export const isListed = (
	profile: Pick<TraderProfile, "platform" | "postCount">,
) => profile.platform === "x.com" && profile.postCount >= MIN_TRADER_POSTS;

/** A listed trader as their row shows them, from all their visible posts in the window. */
export type ListedTrader = FeedTrader & {
	postCount: number;
	latestPostedAt: string;
	/** The tickers they name most, most often first. */
	tickers: string[];
	/** The kind of trade they post about most, if any of their posts has one. */
	kind: TradeKind | null;
	/** Every kind of trade among their posts, in the chips' order. */
	kinds: TradeKind[];
	languages: string[];
};

export type TraderList = {
	version: 1;
	digestWindow: XPage["digestWindow"];
	freshness: XPage["freshness"];
	postsThrough: string | null;
	/** When the collector read the listed traders' numbers, or null with no reading. */
	metricsChecked: XPage["metricsChecked"];
	/** Most viewed first. */
	traders: ListedTrader[];
};

/** What the trader page's loader sends: the list, and the structured data's first screen. */
export type TraderListData = PageData<
	TraderList,
	{ listItems: DirectoryListItem[] }
>;

/** One trader's posts, as the existing feed API answers `?trader=<handle>`. */
export type TraderPostsResponse = { handle: string; posts: FeedPost[] };

/**
 * The page's data from the store: the X snapshot's traders that pass the rule, summed up from
 * `posts`, which are every listed trader's visible posts in the window from that same read.
 */
export function toTraderList(
	snapshot: LiveSnapshot,
	posts: readonly SavedPost[],
): TraderList {
	const byAuthor = new Map<string, SavedPost[]>();
	for (const post of posts) {
		const key = post.handle.toLowerCase();
		byAuthor.set(key, [...(byAuthor.get(key) ?? []), post]);
	}
	const traders = (snapshot.profiles ?? [])
		.filter(isListed)
		.flatMap((profile) => {
			const authored = byAuthor.get(profile.handle.toLowerCase());
			if (!authored) return [];
			const tickers = countValues(
				authored.flatMap((post) =>
					post.tickers.filter((ticker) => ticker !== "Other"),
				),
			);
			const filed = authored.flatMap((post) =>
				isTradeKind(post.structure) ? [post.structure] : [],
			);
			const kind = countValues(filed)[0]?.value;
			return [
				{
					handle: profile.handle,
					name: profile.name,
					avatar: profile.avatar,
					topViews: profile.topViews,
					postCount: profile.postCount,
					latestPostedAt: profile.latestPostedAt,
					tickers: tickers.slice(0, TRADER_TICKERS).map(({ value }) => value),
					kind: kind && isTradeKind(kind) ? kind : null,
					kinds: TRADE_KINDS.filter((item) => filed.includes(item)),
					languages: profile.languages,
				},
			];
		});
	return {
		version: 1,
		digestWindow: snapshot.digestWindow,
		freshness: snapshot.freshness,
		postsThrough: snapshot.postsThrough,
		metricsChecked: metricsRange(posts),
		traders: traders.sort(byBestPost),
	};
}

export type TraderSort = "views" | "posts" | "latest";
export const TRADER_SORTS: readonly TraderSort[] = ["views", "posts", "latest"];
export type TraderFilters = {
	kind: "all" | TradeKind;
	/** The name search's text; empty lists everyone. */
	query: string;
	sort: TraderSort;
};
export const DEFAULT_TRADER_FILTERS: TraderFilters = {
	kind: "all",
	query: "",
	sort: "views",
};

/** The rail's order: their best post's views. Views measure attention, not accuracy. */
const byBestPost = (a: ListedTrader, b: ListedTrader) =>
	(b.topViews ?? -1) - (a.topViews ?? -1) || a.handle.localeCompare(b.handle);
const ORDERS: Record<TraderSort, (a: ListedTrader, b: ListedTrader) => number> =
	{
		views: byBestPost,
		posts: (a, b) => b.postCount - a.postCount || byBestPost(a, b),
		latest: (a, b) =>
			Date.parse(b.latestPostedAt) - Date.parse(a.latestPostedAt) ||
			byBestPost(a, b),
	};

/** The traders the search lets through, before the kind chips. */
const searched = (traders: readonly ListedTrader[], query: string) =>
	query.trim() ? searchTraders(traders, query) : [...traders];

export function selectTraders(
	traders: readonly ListedTrader[],
	filters: TraderFilters,
): ListedTrader[] {
	return searched(traders, filters.query)
		.filter(
			(trader) => filters.kind === "all" || trader.kinds.includes(filters.kind),
		)
		.sort(ORDERS[filters.sort]);
}

/** Each kind chip with the traders it would show, the search applied. */
export function kindFacets(
	traders: readonly ListedTrader[],
	filters: TraderFilters,
) {
	const pool = searched(traders, filters.query);
	return {
		all: pool.length,
		values: TRADE_KINDS.map((kind) => ({
			value: kind,
			count: pool.filter((trader) => trader.kinds.includes(kind)).length,
		})),
	};
}

/** The structured data's list: the traders a first visit shows on its first screen. */
export function firstScreenListed(list: TraderList): DirectoryListItem[] {
	return selectTraders(list.traders, DEFAULT_TRADER_FILTERS)
		.slice(0, TRADER_STEP)
		.map((trader) => ({
			name: `${trader.name} (@${trader.handle})`,
			url: traderUrl(trader),
		}));
}

/** How many traders the page lists, for the feed's link to it. */
export const listedCount = (snapshot: LiveSnapshot) =>
	(snapshot.profiles ?? []).filter(isListed).length;
