import type { Tweet } from "react-tweet/api";

/** The public directory: traders built from their posts, the X posts saved, and how a reader narrows both. */

export type TraderPlatform = "x.com" | "reddit.com";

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

export type SavedPost = {
	id: string;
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
	/** The newest post the read found, shown or not: a page lists only the most-viewed. */
	postsThrough: string | null;
};

/** The feed adds the trader list only when it read Notion, so a copy of it is never a fallback. */
/** `embeds` is X's own data for the embedded posts, keyed by post id, for the page's X embeds. */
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
export type TradersPageData = PageData<
	LiveSnapshot,
	{ listItems: DirectoryListItem[] }
>;

/** One prolific account can't fill the most-viewed list, and the saved list stays small. */
export const MAX_POSTS_PER_AUTHOR = 3;
export const MAX_SAVED_POSTS = 300;
/** The first screen's short list. */
export const MOST_VIEWED_TRADERS = 5;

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

/** Platform first, then reach: views on X, score on Reddit; then post count, then handle. */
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

/** The X traders whose best post in the window drew the most views. */
export function mostViewedTraders(
	profiles: readonly TraderProfile[],
): TraderProfile[] {
	return profiles
		.filter((profile) => profile.platform === "x.com" && profile.topViews)
		.sort(compareTraders)
		.slice(0, MOST_VIEWED_TRADERS);
}

/**
 * How many saved posts also appear as X embeds. A fixed number, not a view count: each embed's
 * images load from X, so the page asks X for the same few however busy the window was.
 */
export const MAX_EMBEDS = 12;

/** The posts shown as X embeds: the {@link MAX_EMBEDS} most-viewed with a measured view count. */
export function embeddedPosts<Post extends Pick<SavedPost, "id" | "views">>(
	posts: readonly Post[],
): Post[] {
	return posts
		.filter((post) => post.views !== null)
		.sort((a, b) => (b.views ?? 0) - (a.views ?? 0) || a.id.localeCompare(b.id))
		.slice(0, MAX_EMBEDS);
}

export function platformOf(profile: Pick<TraderProfile, "platform">) {
	return PLATFORMS.find((item) => item.id === profile.platform) ?? PLATFORMS[0];
}

export function formatHandle(
	profile: Pick<TraderProfile, "platform" | "handle">,
): string {
	return `${platformOf(profile).handlePrefix}${profile.handle}`;
}

/** Stable across platforms, so the same handle on X and Reddit keeps separate anchors. */
export function profileAnchor(
	profile: Pick<TraderProfile, "platform" | "handle">,
): string {
	const prefix =
		profile.platform === "x.com" ? "" : `${platformOf(profile).anchor}-`;
	return `trader-${prefix}${profile.handle.toLowerCase()}`;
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

export type PostSummary = {
	count: number;
	topViews: number | null;
	topPostId: string;
};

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

/** The days these posts' metrics were read, or null when any post has no recorded reading. */
export function formatMetricsChecked(
	posts: readonly Pick<SavedPost, "metricsCapturedAt">[],
): string | null {
	const readings = posts.flatMap((post) =>
		post.metricsCapturedAt ? [Date.parse(post.metricsCapturedAt)] : [],
	);
	if (readings.length === 0 || readings.length < posts.length) return null;
	return formatDateRange(
		new Date(Math.min(...readings)).toISOString(),
		new Date(Math.max(...readings)).toISOString(),
	);
}

export const directoryListItems = (
	profiles: readonly TraderProfile[],
): DirectoryListItem[] =>
	mostViewedTraders(profiles).map((profile) => ({
		name: `${profile.name} (${formatHandle(profile)})`,
		url: profile.profileUrl,
	}));
