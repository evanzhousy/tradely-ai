import type { Locale } from "@/i18n/messages";
import { type FeedPost, readerLanguages } from "./feed-model";
import type { DirectoryListItem, PageData, SnapshotFreshness } from "./model";
import type { RedditPost } from "./reddit-model";
import type { YouTubePost } from "./youtube-model";

/**
 * The home page: the most active traders on X, YouTube and Reddit, the tickers they name, and their
 * latest posts. Everything here is a pure function of the store's posts.
 *
 * The three sources can't be ranked on one number: a YouTube channel's views, an X post's views and
 * a Reddit post's upvotes measure different things. So each source ranks its own people by reach, and
 * "All" takes the sources in turn: everyone's first, then everyone's second.
 */

/** In the order "All" takes them. */
export const HOME_SOURCES = ["x", "youtube", "reddit"] as const;
export type HomeSource = (typeof HOME_SOURCES)[number];
export type HomeScope = "all" | HomeSource;
export const HOME_SCOPES: readonly HomeScope[] = ["all", ...HOME_SOURCES];

/** The page covers the days that end at the newest post of any source. */
export const HOME_DAYS = 7;
/** Posts in those days before someone is listed. A video takes longer to make than an X post. */
export const MIN_HOME_POSTS: Record<HomeSource, number> = {
	x: 3,
	youtube: 2,
	reddit: 2,
};
const TICKER_ROWS = 8;
export const HOME_POSTS = 9;
/** The names a ticker's row shows, most reach first. */
const TOP_PEOPLE = 4;

export type HomePerson = {
	/** `<source>:<lower-case handle>`, so one name on two sources stays two people. */
	key: string;
	source: HomeSource;
	handle: string;
	name: string;
	/** Tradely's own path for the picture, or null for the initial. */
	avatar: string | null;
	/** Their page on the source, or null when the stored handle doesn't make a working link. */
	url: string | null;
};

/** One post in the window, as its source's own card shows it. */
export type HomePost = {
	person: string;
	/** Bullish, Bearish, Neutral, Mixed or empty, as the collection filed it. */
	bias: string;
} & (
	| { source: "x"; post: FeedPost }
	| { source: "youtube"; post: YouTubePost }
	| { source: "reddit"; post: RedditPost }
);

/** What the store keeps for this page. */
export type HomeData = {
	readAt: string;
	from: string;
	to: string;
	people: HomePerson[];
	posts: HomePost[];
};

/** A listed person: at least {@link MIN_HOME_POSTS} posts in the window. */
export type Voice = HomePerson & {
	/** Their place by reach among their own source's listed people, from 1. */
	rank: number;
	posts: number;
	/** Views on X and YouTube, upvotes on Reddit, added over the window's posts. */
	reach: number;
	bullish: number;
	bearish: number;
	latest: string;
	/** Every ticker they named, with how many of their posts name it, most first. */
	tickers: [symbol: string, posts: number][];
};

export type TickerRow = {
	symbol: string;
	/** People who named it, listed or not. */
	people: number;
	bySource: Record<HomeSource, number>;
	posts: number;
	bullish: number;
	bearish: number;
	top: HomePerson[];
};

export type HomeCard = HomePost & { author: HomePerson };

export type HomePick =
	| { kind: "person"; key: string }
	| { kind: "ticker"; symbol: string };

/** What a change of source or pick loads: its posts, and a picked ticker's own row. */
export type HomeSelection = { posts: HomeCard[]; ticker: TickerRow | null };

export type HomePage = {
	from: string;
	to: string;
	freshness: SnapshotFreshness;
	totals: Record<HomeScope, { people: number; posts: number }>;
	/** Listed people of every source, each source by reach. */
	voices: Voice[];
	tickers: Record<HomeScope, TickerRow[]>;
	/** The first screen's posts: every source, nothing picked. */
	posts: HomeCard[];
};
export type HomePageData = PageData<
	HomePage,
	{ listItems: DirectoryListItem[] }
>;

export const personKey = (source: HomeSource, handle: string) =>
	`${source}:${handle.toLowerCase()}`;

export const reachOf = (item: HomePost): number =>
	(item.source === "reddit" ? item.post.score : item.post.views) ?? 0;

const inScope = (source: HomeSource, scope: HomeScope) =>
	scope === "all" || source === scope;

/** "Other" is the source's placeholder, not a ticker a reader can look up. */
const tickersOf = ({ post }: HomePost) => [
	...new Set(post.tickers.filter((ticker) => ticker !== "Other")),
];

const newestFirst = (a: HomePost, b: HomePost) =>
	Date.parse(b.post.postedAt) - Date.parse(a.post.postedAt) ||
	a.post.id.localeCompare(b.post.id);

/** One from each source in turn, each source in the order given. */
function inTurn<Item extends { source: HomeSource }>(
	items: readonly Item[],
): Item[] {
	const queues = HOME_SOURCES.map((source) =>
		items.filter((item) => item.source === source),
	);
	const longest = Math.max(...queues.map((queue) => queue.length));
	return Array.from({ length: longest }, (_, index) =>
		queues.flatMap((queue) => queue[index] ?? []),
	).flat();
}

/** The window's posts, from every post the read accepted. */
export function toHomeData(
	readAt: string,
	people: readonly HomePerson[],
	posts: readonly HomePost[],
): HomeData {
	const newest = posts.reduce(
		(latest, { post }) => Math.max(latest, Date.parse(post.postedAt)),
		0,
	);
	const to = newest || Date.parse(readAt);
	const from = to - HOME_DAYS * 86_400_000;
	const known = new Set(people.map((person) => person.key));
	const kept = posts.filter(
		(item) => known.has(item.person) && Date.parse(item.post.postedAt) >= from,
	);
	const writers = new Set(kept.map((item) => item.person));
	return {
		readAt,
		from: new Date(from).toISOString(),
		to: new Date(to).toISOString(),
		people: people.filter((person) => writers.has(person.key)),
		posts: kept,
	};
}

function toVoices(data: HomeData): Voice[] {
	const byPerson = new Map<string, HomePost[]>();
	for (const item of data.posts) {
		const posts = byPerson.get(item.person);
		if (posts) posts.push(item);
		else byPerson.set(item.person, [item]);
	}
	const voices = data.people.flatMap((person): Voice[] => {
		const posts = byPerson.get(person.key) ?? [];
		if (posts.length < MIN_HOME_POSTS[person.source]) return [];
		const tickers = new Map<string, number>();
		for (const symbol of posts.flatMap(tickersOf)) {
			tickers.set(symbol, (tickers.get(symbol) ?? 0) + 1);
		}
		return [
			{
				...person,
				rank: 0,
				posts: posts.length,
				reach: posts.reduce((sum, item) => sum + reachOf(item), 0),
				bullish: posts.filter((item) => item.bias === "Bullish").length,
				bearish: posts.filter((item) => item.bias === "Bearish").length,
				latest: [...posts].sort(newestFirst)[0]?.post.postedAt ?? data.to,
				tickers: [...tickers].sort(
					(a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
				),
			},
		];
	});
	return HOME_SOURCES.flatMap((source) =>
		voices
			.filter((voice) => voice.source === source)
			.sort((a, b) => b.reach - a.reach || a.key.localeCompare(b.key))
			.map((voice, index) => ({ ...voice, rank: index + 1 })),
	);
}

function tickerRow(
	symbol: string,
	posts: readonly HomePost[],
	people: ReadonlyMap<string, HomePerson>,
): TickerRow {
	const reach = new Map<string, number>();
	for (const item of posts) {
		reach.set(item.person, (reach.get(item.person) ?? 0) + reachOf(item));
	}
	const named = [...reach]
		.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
		.flatMap(([key]) => people.get(key) ?? []);
	const count = (source: HomeSource) =>
		named.filter((person) => person.source === source).length;
	return {
		symbol,
		people: named.length,
		bySource: {
			x: count("x"),
			youtube: count("youtube"),
			reddit: count("reddit"),
		},
		posts: posts.length,
		bullish: posts.filter((item) => item.bias === "Bullish").length,
		bearish: posts.filter((item) => item.bias === "Bearish").length,
		top: inTurn(named).slice(0, TOP_PEOPLE),
	};
}

function tickerRows(data: HomeData, scope: HomeScope): TickerRow[] {
	const people = new Map(data.people.map((person) => [person.key, person]));
	const bySymbol = new Map<string, HomePost[]>();
	for (const item of data.posts) {
		if (!inScope(item.source, scope)) continue;
		for (const symbol of tickersOf(item)) {
			const posts = bySymbol.get(symbol);
			if (posts) posts.push(item);
			else bySymbol.set(symbol, [item]);
		}
	}
	return [...bySymbol]
		.map(([symbol, posts]) => tickerRow(symbol, posts, people))
		.sort(
			(a, b) =>
				b.people - a.people ||
				b.posts - a.posts ||
				a.symbol.localeCompare(b.symbol),
		)
		.slice(0, TICKER_ROWS);
}

/**
 * The newest posts for a source and a pick, the sources in turn. With nothing picked they come from
 * the listed people, in the reader's languages; a picked trader or ticker shows every language.
 */
export function selectHome(
	data: HomeData,
	scope: HomeScope,
	pick: HomePick | null,
	locale: Locale,
): HomeSelection {
	const people = new Map(data.people.map((person) => [person.key, person]));
	const scoped = data.posts.filter((item) => inScope(item.source, scope));
	const listed = pick
		? null
		: new Set(toVoices(data).map((voice) => voice.key));
	const matching = scoped.filter((item) =>
		pick?.kind === "person"
			? item.person === pick.key
			: pick
				? item.post.tickers.includes(pick.symbol)
				: listed?.has(item.person) &&
					readerLanguages(locale).includes(item.post.language),
	);
	return {
		posts: inTurn([...matching].sort(newestFirst))
			.slice(0, HOME_POSTS)
			.flatMap((item) => {
				const author = people.get(item.person);
				return author ? [{ ...item, author }] : [];
			}),
		ticker:
			pick?.kind === "ticker" && matching.length > 0
				? tickerRow(pick.symbol, matching, people)
				: null,
	};
}

export function toHomePage(
	data: HomeData,
	freshness: SnapshotFreshness,
	locale: Locale,
): HomePage {
	const perScope = <Value>(value: (scope: HomeScope) => Value) =>
		Object.fromEntries(
			HOME_SCOPES.map((scope) => [scope, value(scope)]),
		) as Record<HomeScope, Value>;
	return {
		from: data.from,
		to: data.to,
		freshness,
		totals: perScope((scope) => ({
			people: data.people.filter((person) => inScope(person.source, scope))
				.length,
			posts: data.posts.filter((item) => inScope(item.source, scope)).length,
		})),
		voices: toVoices(data),
		tickers: perScope((scope) => tickerRows(data, scope)),
		posts: selectHome(data, "all", null, locale).posts,
	};
}

export type HomeSort = "reach" | "posts" | "latest";

/** The listed people for a source and a picked ticker. Only reach needs the sources in turn. */
export function selectVoices(
	voices: readonly Voice[],
	scope: HomeScope,
	symbol: string | null,
	sort: HomeSort,
): Voice[] {
	const matching = voices.filter(
		(voice) =>
			inScope(voice.source, scope) &&
			(symbol === null || voice.tickers.some(([name]) => name === symbol)),
	);
	if (sort === "reach") return inTurn(matching);
	return matching.sort(
		(a, b) =>
			(sort === "posts"
				? b.posts - a.posts
				: Date.parse(b.latest) - Date.parse(a.latest)) ||
			a.rank - b.rank ||
			a.key.localeCompare(b.key),
	);
}

/** People the list shows first, and how many more each time. */
export const VOICE_STEP = 12;

/** The structured data's list: the people the first screen shows, who have a page to link to. */
export const firstScreenVoices = (page: HomePage): DirectoryListItem[] =>
	selectVoices(page.voices, "all", null, "reach")
		.slice(0, VOICE_STEP)
		.flatMap(({ name, url }) => (url ? [{ name, url }] : []));
