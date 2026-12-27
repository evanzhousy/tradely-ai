import "@tanstack/react-start/server-only";
import type {
	PostTopic,
	SavedPost,
	TraderProfile,
} from "@/features/options-traders/model";
import type { RedditPost } from "@/features/options-traders/reddit-model";
import type { StoreData } from "./options-traders-store.server";

/**
 * Tradely's trader data for the MCP tools and the ticker pages: the same stored read the options-traders pages show, so
 * a tool call never reads Notion itself. Posts go out as short excerpts with a link to the original,
 * never as whole texts, and each answer says which window of posts it covers.
 */

export const SITE = "https://www.tradely.ai";
export const POSTS_URL = `${SITE}/options-traders/x`;
export const TRADERS_URL = `${SITE}/options-traders/traders`;
export const REDDIT_URL = `${SITE}/options-traders/reddit`;
export const NOT_ADVICE =
	"Posts are traders' public opinions, collected by Tradely. They are not investment advice.";

export type Source = "x" | "reddit";
export type Bias = "bullish" | "bearish" | "neutral" | "mixed";
export const BIASES: readonly Bias[] = [
	"bullish",
	"bearish",
	"neutral",
	"mixed",
];
export const TOPICS: readonly PostTopic[] = [
	"fundamentals",
	"technicals",
	"options_flow",
];

/** One post, from either platform, as a tool returns it. */
export type ToolPost = {
	source: Source;
	id: string;
	url: string;
	author: string;
	authorUrl: string;
	postedAt: string;
	topic: PostTopic | null;
	tickers: string[];
	/** The trader's stated view; Reddit posts carry none. */
	bias: Bias | null;
	structure: string | null;
	excerpt: string;
	/** The post's language code, or `other` when it isn't known. */
	language: string;
	subreddit?: string;
	views?: number | null;
	likes?: number | null;
	score?: number | null;
	comments?: number | null;
};

const EXCERPT = 240;
/** Room after the opening for lines further down that carry a trade's numbers. */
const FIGURES = 140;
const FIGURE_LINE = 90;
const TRAILING_LINKS = /(?:\s*https:\/\/t\.co\/\w+)+\s*$/u;
/** Strikes, contracts, prices, expiries, percentages and index levels: what a trade idea turns on. */
const FIGURE =
	/\$\d[\d,.]*[KMB]?|\b\d+(?:\.\d+)?\s?(?:[CP]\b|calls?\b|puts?\b|DTE\b|strikes?\b)|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d{1,4}\b|\d+(?:\.\d+)?%|\b\d{3,5}(?:\.\d+)?\b/giu;

const oneLine = (text: string) => text.replace(/\s+/gu, " ").trim();

function cutAt(clean: string, length: number): string {
	if (clean.length <= length) return clean;
	const cut = clean.slice(0, length);
	const space = cut.lastIndexOf(" ");
	return `${(space > length * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/**
 * The post's opening and, for a longer post, up to {@link FIGURES} more characters from the later
 * lines with the most figures, in the post's order, so a strike or price further down isn't lost.
 */
export function excerpt(text: string, length = EXCERPT): string {
	const body = text.replace(TRAILING_LINKS, "");
	const clean = oneLine(body);
	const opening = cutAt(clean, length);
	if (opening === clean) return clean;
	const shown = opening.length - 1;
	let position = 0;
	const later: { line: string; at: number; figures: number }[] = [];
	for (const part of body.split(
		// "Nov. 5" and "vs. 20" go on; a sentence starts with anything but a digit or a small letter.
		/\n+|(?<=[.!?])\s+(?![\d\p{Ll}])|(?<=[。！？])/u,
	)) {
		const line = oneLine(part);
		if (!line) continue;
		const at = clean.indexOf(line, position);
		if (at === -1) continue;
		position = at + line.length;
		// A line the opening cuts through continues from the cut.
		const rest = at >= shown ? line : clean.slice(shown, position).trim();
		if (position <= shown || !rest) continue;
		const kept = cutAt(rest, FIGURE_LINE);
		const figures = kept.match(FIGURE)?.length ?? 0;
		if (figures) later.push({ line: kept, at, figures });
	}
	let room = FIGURES;
	const picked = later
		.sort((a, b) => b.figures - a.figures || a.at - b.at)
		.filter(({ line }) => {
			if (line.length + 3 > room) return false;
			room -= line.length + 3;
			return true;
		})
		.sort((a, b) => a.at - b.at);
	if (!picked.length) return opening;
	let joined = opening;
	let end = -1;
	for (const { line, at } of picked) {
		// Lines that follow each other read on; anything left out between two is marked.
		joined += joined.endsWith("…") || at === end ? ` ${line}` : ` … ${line}`;
		end = line.endsWith("…") ? -1 : at + line.length + 1;
	}
	return joined.endsWith("…") || end > clean.length ? joined : `${joined} …`;
}

export const normalTicker = (value: string) =>
	value.trim().replace(/^\$/u, "").toUpperCase();

const realTickers = (tickers: readonly string[]) =>
	[...new Set(tickers.map(normalTicker))].filter(
		(ticker) => ticker && ticker !== "OTHER",
	);

export function biasOf(value: string | null | undefined): Bias | null {
	const lower = value?.trim().toLowerCase();
	return BIASES.find((bias) => bias === lower) ?? null;
}

function fromX(post: SavedPost): ToolPost {
	return {
		source: "x",
		id: post.id,
		url: post.url || `https://x.com/${post.handle}/status/${post.id}`,
		author: post.handle,
		authorUrl: `https://x.com/${post.handle}`,
		postedAt: post.postedAt,
		topic: post.topic,
		tickers: realTickers(post.tickers),
		bias: biasOf(post.bias),
		structure: post.structure || null,
		excerpt: excerpt(post.text),
		language: post.language,
		views: post.views,
		likes: post.likes,
	};
}

function fromReddit(post: RedditPost): ToolPost {
	return {
		source: "reddit",
		id: post.id,
		url: post.url,
		author: post.author,
		authorUrl: `https://www.reddit.com/user/${post.author}`,
		postedAt: post.postedAt,
		topic: post.topic,
		tickers: realTickers(post.tickers),
		bias: null,
		structure: post.structure || null,
		excerpt: excerpt(post.title),
		language: post.language,
		subreddit: post.subreddit,
		score: post.score,
		comments: post.comments,
	};
}

/** Every post the stored read holds, newest first: X's most-viewed plus the listed traders' posts, and Reddit. */
export function allPosts(data: StoreData): ToolPost[] {
	const x = new Map<string, SavedPost>();
	for (const post of [...data.x.posts, ...data.traderPosts])
		x.set(post.id, post);
	return [
		...[...x.values()].map(fromX),
		...data.reddit.posts.map(fromReddit),
	].sort((a, b) => Date.parse(b.postedAt) - Date.parse(a.postedAt));
}

/** The window the answer covers, so an assistant never presents a few days as all of history. */
export function coverage(data: StoreData) {
	return {
		from: data.x.digestWindow.from,
		to: data.x.digestWindow.to,
		readAt: data.readAt,
	};
}

export type PostFilters = {
	ticker?: string;
	topic?: PostTopic;
	bias?: Bias;
	source?: Source;
	trader?: string;
	/** Language codes, such as `en`; a post in any of them matches. */
	languages?: readonly string[];
	/** The period, in milliseconds, both ends included. */
	from?: number;
	to?: number;
};

export function filterPosts(
	posts: readonly ToolPost[],
	filters: PostFilters,
): ToolPost[] {
	const ticker = filters.ticker ? normalTicker(filters.ticker) : null;
	const trader = filters.trader?.replace(/^[@/]|^u\//u, "").toLowerCase();
	const {
		from = Number.NEGATIVE_INFINITY,
		to = Number.POSITIVE_INFINITY,
		languages,
	} = filters;
	return posts.filter(
		(post) =>
			(!ticker || post.tickers.includes(ticker)) &&
			(!filters.topic || post.topic === filters.topic) &&
			(!filters.bias || post.bias === filters.bias) &&
			(!filters.source || post.source === filters.source) &&
			(!trader || post.author.toLowerCase() === trader) &&
			(!languages?.length || languages.includes(post.language)) &&
			Date.parse(post.postedAt) >= from &&
			Date.parse(post.postedAt) <= to,
	);
}

/** Bullish, bearish, neutral and mixed counts, and the ticker's share of all ticker mentions (its mindshare). */
export function tickerSentiment(posts: readonly ToolPost[], ticker: string) {
	const symbol = normalTicker(ticker);
	const mentioning = posts.filter((post) => post.tickers.includes(symbol));
	const bias = Object.fromEntries(BIASES.map((value) => [value, 0])) as Record<
		Bias,
		number
	>;
	for (const post of mentioning) if (post.bias) bias[post.bias] += 1;
	const mentions = posts.reduce((sum, post) => sum + post.tickers.length, 0);
	const leaders = new Map<string, number>();
	for (const post of posts)
		for (const item of post.tickers)
			leaders.set(item, (leaders.get(item) ?? 0) + 1);
	const rank =
		[...leaders]
			.sort((a, b) => b[1] - a[1])
			.findIndex(([item]) => item === symbol) + 1;
	const directional = bias.bullish + bias.bearish;
	return {
		ticker: symbol,
		posts: mentioning.length,
		traders: new Set(mentioning.map((post) => `${post.source}:${post.author}`))
			.size,
		bias,
		bullishShare: directional ? bias.bullish / directional : null,
		mindshare: mentions ? mentioning.length / mentions : 0,
		mindshareRank: rank || null,
		top: [...mentioning]
			.sort((a, b) => engagement(b) - engagement(a))
			.slice(0, 5),
	};
}

export function topTickers(posts: readonly ToolPost[], limit: number) {
	const counts = new Map<string, number>();
	for (const post of posts)
		for (const item of post.tickers)
			counts.set(item, (counts.get(item) ?? 0) + 1);
	return [...counts]
		.sort((a, b) => b[1] - a[1])
		.slice(0, limit)
		.map(([ticker, posts]) => ({ ticker, posts }));
}

/** Tickers for the whole market, which lead most days and so say little about the day. */
const MARKET_TICKERS: ReadonlySet<string> = new Set([
	"SPY",
	"SPX",
	"SPXW",
	"XSP",
	"ES",
	"QQQ",
	"NDX",
	"NQ",
	"IWM",
	"RUT",
	"DIA",
	"VIX",
]);
const DAY_MS = 86_400_000;

/**
 * The three tickers most traders posted about in the day that ends at the newest post, each with its
 * most-engaged post, one about that ticker alone where there is one. Everyone gets the same answer, and it uses no credits.
 */
export function dailyPreview(posts: readonly ToolPost[], now = Date.now()) {
	const past = posts.filter((post) => Date.parse(post.postedAt) <= now);
	const newest = Math.max(...past.map((post) => Date.parse(post.postedAt)));
	if (!Number.isFinite(newest)) return null;
	const from = newest - DAY_MS;
	const day = past.filter((post) => Date.parse(post.postedAt) > from);
	const byTicker = new Map<string, ToolPost[]>();
	for (const post of day)
		for (const ticker of post.tickers)
			if (!MARKET_TICKERS.has(ticker))
				byTicker.set(ticker, [...(byTicker.get(ticker) ?? []), post]);
	const traders = (mentioning: readonly ToolPost[]) =>
		new Set(mentioning.map((post) => `${post.source}:${post.author}`)).size;
	const used = new Set<string>();
	const tickers = [...byTicker]
		.sort((a, b) => traders(b[1]) - traders(a[1]) || b[1].length - a[1].length)
		.slice(0, 3)
		.map(([ticker, mentioning]) => {
			// Posts about this ticker alone come first: a long ticker list says little about any of them.
			const ranked = [...mentioning].sort(
				(a, b) =>
					Number(a.tickers.length > 1) - Number(b.tickers.length > 1) ||
					engagement(b) - engagement(a),
			);
			// A post that names several tickers stands for one of them only, where there is another.
			const post = ranked.find((item) => !used.has(item.url)) ?? ranked[0];
			if (post) used.add(post.url);
			return {
				ticker,
				posts: mentioning.length,
				traders: traders(mentioning),
				bullish: mentioning.filter((item) => item.bias === "bullish").length,
				bearish: mentioning.filter((item) => item.bias === "bearish").length,
				neutralOrMixed: mentioning.filter(
					(item) => item.bias === "neutral" || item.bias === "mixed",
				).length,
				post: post ?? null,
			};
		});
	return {
		coverage: {
			from: new Date(from).toISOString(),
			to: new Date(newest).toISOString(),
		},
		tickers,
	};
}

const engagement = (post: ToolPost) =>
	post.views ?? (post.likes ?? 0) * 50 + (post.score ?? 0) * 20;

/** A trader as a tool lists them, summed up from their posts in the window. */
export type ToolTrader = {
	source: Source;
	handle: string;
	name: string;
	url: string;
	posts: number;
	latestPostedAt: string;
	topics: PostTopic[];
	tickers: string[];
	bias: Record<Bias, number>;
	topViews: number | null;
	followers: number | null;
};

export type TraderSort = "posts" | "views" | "latest";

export function tradersFrom(
	posts: readonly ToolPost[],
	profiles: readonly TraderProfile[] = [],
): ToolTrader[] {
	const names = new Map(
		profiles.map((profile) => [
			`${profile.platform === "x.com" ? "x" : "reddit"}:${profile.handle.toLowerCase()}`,
			profile,
		]),
	);
	const byAuthor = new Map<string, ToolPost[]>();
	for (const post of posts) {
		const key = `${post.source}:${post.author.toLowerCase()}`;
		byAuthor.set(key, [...(byAuthor.get(key) ?? []), post]);
	}
	return [...byAuthor].flatMap(([key, authored]) => {
		const first = authored[0];
		if (!first) return [];
		const profile = names.get(key);
		const bias = Object.fromEntries(
			BIASES.map((value) => [value, 0]),
		) as Record<Bias, number>;
		for (const post of authored) if (post.bias) bias[post.bias] += 1;
		const views = authored.flatMap((post) =>
			typeof post.views === "number" ? [post.views] : [],
		);
		return [
			{
				source: first.source,
				handle: profile?.handle ?? first.author,
				name: profile?.name ?? first.author,
				url: profile?.profileUrl ?? first.authorUrl,
				posts: authored.length,
				latestPostedAt: authored[0]?.postedAt ?? first.postedAt,
				topics: TOPICS.filter((topic) =>
					authored.some((post) => post.topic === topic),
				),
				tickers: topTickers(authored, 5).map(({ ticker }) => ticker),
				bias,
				topViews: views.length ? Math.max(...views) : null,
				followers: profile?.followers ?? null,
			},
		];
	});
}

export function sortTraders(traders: ToolTrader[], sort: TraderSort) {
	const by = {
		posts: (a: ToolTrader, b: ToolTrader) => b.posts - a.posts,
		views: (a: ToolTrader, b: ToolTrader) =>
			(b.topViews ?? -1) - (a.topViews ?? -1),
		latest: (a: ToolTrader, b: ToolTrader) =>
			Date.parse(b.latestPostedAt) - Date.parse(a.latestPostedAt),
	}[sort];
	return [...traders].sort((a, b) => by(a, b) || b.posts - a.posts);
}

const number = (value: number | null | undefined) =>
	typeof value === "number" ? value.toLocaleString("en-US") : null;

/** A time as the tools print it, such as `2026-12-24 19:45 UTC`. */
export const utcTime = (value: string | number) =>
	`${new Date(value).toISOString().slice(0, 16).replace("T", " ")} UTC`;

/** One line per post, for hosts that show only text. */
export function postLine(post: ToolPost): string {
	const where =
		post.source === "x"
			? `@${post.author} on X`
			: `u/${post.author} in r/${post.subreddit}`;
	const facts = [
		utcTime(post.postedAt),
		post.topic?.replace("_", " "),
		post.bias,
		post.tickers.length ? post.tickers.map((t) => `$${t}`).join(" ") : null,
		post.language === "en" || post.language === "other"
			? null
			: `language ${post.language}`,
		post.source === "x" && number(post.views)
			? `${number(post.views)} views`
			: null,
		post.source === "reddit" && number(post.score)
			? `${number(post.score)} upvotes`
			: null,
	].filter(Boolean);
	return `- ${where} (${facts.join(", ")}): "${post.excerpt}" ${post.url}`;
}

export function traderLine(trader: ToolTrader): string {
	const prefix = trader.source === "x" ? "@" : "u/";
	const directional = trader.bias.bullish + trader.bias.bearish;
	const facts = [
		`${trader.posts} post${trader.posts === 1 ? "" : "s"}`,
		trader.tickers.length
			? `mostly ${trader.tickers.map((t) => `$${t}`).join(" ")}`
			: null,
		directional
			? `${trader.bias.bullish} bullish / ${trader.bias.bearish} bearish / ${trader.bias.neutral + trader.bias.mixed} neutral or mixed`
			: null,
		trader.topViews ? `top post ${number(trader.topViews)} views` : null,
		`last posted ${trader.latestPostedAt.slice(0, 10)}`,
	].filter(Boolean);
	return `- ${trader.name} (${prefix}${trader.handle}, ${trader.source === "x" ? "X" : "Reddit"}): ${facts.join(", ")}. ${trader.url}`;
}
