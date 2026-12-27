import type { Tweet } from "react-tweet/api";

/** The public directory: traders built from their posts, the X posts saved, and how a reader narrows both. */

export type TraderPlatform = "x.com" | "reddit.com" | "youtube.com";

export const PLATFORMS: readonly {
	id: TraderPlatform;
	anchor: string;
	label: string;
	audience: string | null;
	handlePrefix: string;
}[] = [
	{
		id: "x.com",
		anchor: "x",
		label: "X",
		audience: "followers",
		handlePrefix: "@",
	},
	{
		id: "reddit.com",
		anchor: "reddit",
		label: "Reddit",
		audience: null,
		handlePrefix: "u/",
	},
	{
		id: "youtube.com",
		anchor: "youtube",
		label: "YouTube",
		audience: null,
		handlePrefix: "",
	},
];

/** The three topics Tradely Posts files a post under. */
export type PostTopic = "technicals" | "fundamentals" | "options_flow";
export const POST_TOPICS: readonly PostTopic[] = [
	"technicals",
	"fundamentals",
	"options_flow",
];
/** A topic tab: every post, or one topic's. */
export type TopicFilter = "all" | PostTopic;
export const TOPIC_FILTERS: readonly TopicFilter[] = ["all", ...POST_TOPICS];
export const matchesTopic = (
	topic: PostTopic | null | undefined,
	filter: TopicFilter,
) => filter === "all" || topic === filter;

/**
 * A trader is built from their visible posts: every author with one is listed. The fields after
 * `topLikes` came from the retired roster; Tradely Posts has none of them today, so each is optional
 * and a card hides it when it is missing.
 */
export type TraderProfile = {
	platform: TraderPlatform;
	handle: string;
	name: string;
	profileUrl: string;
	/**
	 * Tradely's own path for the trader's picture (`/api/options-traders/avatar/x/<handle>`), or
	 * null for the initial. Never a link to the platform's own image host.
	 */
	avatar: string | null;
	/** The newest avatar link Notion holds; kept on the server for the avatar route, never sent. */
	avatarSource?: string;
	languages: string[];
	topics: PostTopic[];
	/** Visible posts in the feed's window, not only the saved ones. */
	postCount: number;
	latestPostedAt: string;
	/** The author's most-viewed post on X, and the most-liked (on Reddit, the top score). */
	topViews: number | null;
	topLikes: number | null;
	type?: "individual" | "institutional";
	description?: string;
	focus?: string[];
	cadence?: string | null;
	activity?: string;
	followers?: number | null;
	followersAsOf?: string;
	rank?: number;
};

/** A picture's own width and height, so a card keeps its room before it loads. */
export type PostPicture = { width: number; height: number };

export type SavedPost = {
	id: string;
	/** The size of the post's first picture, which Tradely's own route serves; absent when it has none. */
	picture?: PostPicture;
	handle: string;
	url: string;
	postedAt: string;
	digestDate: string | null;
	capturedAt: string | null;
	metricsCapturedAt: string | null;
	text: string;
	language: string;
	topic: PostTopic | null;
	tickers: string[];
	structure: string;
	bias: string;
	views: number | null;
	likes: number | null;
	reposts: number | null;
};

export type SnapshotFreshness = {
	dataSyncedAt: string | null;
	sourceUpdatedAt: string | null;
	lastAttemptedAt: string | null;
	status: "unrecorded" | "success" | "partial" | "failed";
	/** Why the last read failed, such as `source_not_shared`, while the page shows older data. */
	reason?: string;
};

export type PostSnapshot = {
	version: 1;
	digestWindow: { from: string; to: string };
	freshness: SnapshotFreshness;
	posts: SavedPost[];
	/** The newest post the read found, shown or not. */
	postsThrough: string | null;
};

/** The feed adds the trader list only when it read Notion, so a copy of it is never a fallback. */
/**
 * `embeds` is X's own data for the most-viewed posts, keyed by post id. The store keeps it to confirm
 * with X that those posts still exist; no page shows it.
 */
export type LiveSnapshot = PostSnapshot & {
	profiles?: TraderProfile[];
	embeds?: Record<string, Tweet>;
};

/** What a page's loader returns: the store's data, or why there is none to show. */
export type PageData<Snapshot, Extra = object> =
	| ({ state: "ready"; snapshot: Snapshot } & Extra)
	| {
			state: "unavailable" | "unconfigured";
			snapshot: null;
			reason: string | null;
	  };

/** The structured data's list: the first screen's short list, so it names only what is on screen. */
export type DirectoryListItem = { name: string; url: string };

/** One prolific account can't fill the most-viewed list, and the saved list stays small. */
export const MAX_POSTS_PER_AUTHOR = 3;
export const MAX_SAVED_POSTS = 300;

/** The posts the feed and the saved snapshot keep: most viewed first, a few per author. */
export function topPostsByViews<
	Post extends Pick<SavedPost, "id" | "handle" | "views">,
>(posts: readonly Post[]): Post[] {
	const perAuthor = new Map<string, number>();
	return [...posts]
		.sort(
			(a, b) => (b.views ?? -1) - (a.views ?? -1) || a.id.localeCompare(b.id),
		)
		.filter((post) => {
			const key = post.handle.toLowerCase();
			const seen = perAuthor.get(key) ?? 0;
			perAuthor.set(key, seen + 1);
			return seen < MAX_POSTS_PER_AUTHOR;
		})
		.slice(0, MAX_SAVED_POSTS);
}

/** The home feed opens on the posts from the 24 hours that end at the newest one. */
export const LATEST_HOURS = 24;
/** At most this many of those are kept, newest first, ahead of the most-viewed posts. */
const MAX_LATEST_POSTS = 250;

/** When the latest posts start: {@link LATEST_HOURS} before the newest post, or null with none. */
export function latestFrom(
	posts: readonly Pick<SavedPost, "postedAt">[],
): number | null {
	if (posts.length === 0) return null;
	const newest = Math.max(...posts.map((post) => Date.parse(post.postedAt)));
	return newest - LATEST_HOURS * 3_600_000;
}

/**
 * The posts the saved snapshot keeps: every post from the latest 24 hours (newest first), which the
 * home feed shows, then the most-viewed of the rest, a few per author, up to {@link MAX_SAVED_POSTS}.
 */
export function snapshotPosts<
	Post extends Pick<SavedPost, "id" | "handle" | "views" | "postedAt">,
>(posts: readonly Post[]): Post[] {
	const from = latestFrom(posts);
	const latest = posts
		.filter((post) => from !== null && Date.parse(post.postedAt) >= from)
		.sort(
			(a, b) =>
				Date.parse(b.postedAt) - Date.parse(a.postedAt) ||
				a.id.localeCompare(b.id),
		)
		.slice(0, MAX_LATEST_POSTS);
	const kept = new Set(latest.map((post) => post.id));
	const rest = topPostsByViews(posts.filter((post) => !kept.has(post.id)));
	return [
		...latest,
		...rest.slice(0, Math.max(0, MAX_SAVED_POSTS - latest.length)),
	];
}

/** Platform first, then reach: views on X and YouTube, score on Reddit; then post count, then handle. */
export function compareTraders(a: TraderProfile, b: TraderProfile): number {
	const platformOrder = (profile: TraderProfile) =>
		PLATFORMS.findIndex((item) => item.id === profile.platform);
	const reach = (profile: TraderProfile) =>
		(profile.platform === "reddit.com" ? profile.topLikes : profile.topViews) ??
		-1;
	return (
		platformOrder(a) - platformOrder(b) ||
		reach(b) - reach(a) ||
		b.postCount - a.postCount ||
		a.handle.localeCompare(b.handle)
	);
}

/**
 * How many of the most-viewed posts the store checks with X each day, so a deleted one leaves the
 * page. A fixed number, not a view count: the store asks X about the same few however busy the
 * window was.
 */
export const MAX_EMBEDS = 12;

/** The posts the store checks with X: the {@link MAX_EMBEDS} most-viewed with a measured view count. */
export function embeddedPosts<Post extends Pick<SavedPost, "id" | "views">>(
	posts: readonly Post[],
): Post[] {
	return posts
		.filter((post) => post.views !== null)
		.sort((a, b) => (b.views ?? 0) - (a.views ?? 0) || a.id.localeCompare(b.id))
		.slice(0, MAX_EMBEDS);
}

export function languageLabel(language: string): string {
	// Tradely Posts files a language it can't name, and a missing one, as "other".
	if (language === "other") return "Other or not recorded";
	if (language === "zh") return "Chinese (中文)";
	if (language === "es") return "Spanish (Español)";
	return (
		new Intl.DisplayNames(["en"], { type: "language", fallback: "none" }).of(
			language,
		) ?? language
	);
}

const compactNumber = new Intl.NumberFormat("en-US", {
	notation: "compact",
	maximumFractionDigits: 1,
});
const wholeNumber = new Intl.NumberFormat("en-US");
const utcDate = new Intl.DateTimeFormat("en-US", {
	month: "short",
	day: "numeric",
	year: "numeric",
	timeZone: "UTC",
});
// Date and time are formatted apart and joined here: one combined format joins them with ", " in
// Node but " at " in Safari, which broke hydration there.
const utcTime = new Intl.DateTimeFormat("en-US", {
	hour: "numeric",
	minute: "2-digit",
	timeZone: "UTC",
	timeZoneName: "short",
});

export const formatCompact = (value: number) => compactNumber.format(value);

export const formatMetric = (value: number | null) =>
	value === null ? "Not recorded" : wholeNumber.format(value);

/** Every date on the page is UTC, so server and browser always render the same text. */
export const formatDate = (value: string) => utcDate.format(new Date(value));

/** A date-only source value stays date-only; ICU whitespace is normalised for hydration. */
export function formatRecordedTime(value: string | null): string {
	if (!value) return "Not recorded";
	const formatted = /^\d{4}-\d{2}-\d{2}$/.test(value)
		? utcDate.format(new Date(`${value}T00:00:00Z`))
		: `${utcDate.format(new Date(value))}, ${utcTime.format(new Date(value))}`;
	return formatted.replace(/\s/gu, " ");
}

export const formatDateRange = (from: string, to: string) =>
	utcDate.formatRange(new Date(from), new Date(to)).replace(/\s/gu, " ");
