import {
	matchesTopic,
	type PostTopic,
	type SnapshotFreshness,
	type TopicFilter,
} from "./model";
import type { Translation } from "./translation";

/**
 * A public YouTube video: its title and link, the channel, numbers with the date they were read, and
 * our own summary. Tradely Posts keeps no transcript or description for a video (`Text` is empty on
 * purpose), so the page shows only the title and Tradely's summary.
 */
export type YouTubePost = {
	id: string;
	url: string;
	/** The channel's name as YouTube shows it. */
	channel: string;
	/** The channel's `Author handle`, which groups its videos; a channel ID, an `@handle` or what the collector stored. */
	channelId: string;
	/** The channel's page, or null when the stored handle can't be turned into a working link. */
	channelUrl: string | null;
	/** Tradely's own path for the channel's picture; only the YouTube page's posts carry it. */
	avatar?: string;
	title: string;
	/** The title in the reader's language; absent when it has none. */
	translation?: Translation;
	/** Tradely's Chinese summary; a page gets it only when it is read in Chinese. */
	summary?: string;
	postedAt: string;
	views: number | null;
	likes: number | null;
	metricsCapturedAt: string | null;
	/** The video's language, not the summary's. */
	language: string;
	topic: PostTopic | null;
	tickers: string[];
	structure: string;
};

export type YouTubeSnapshot = {
	version: 1;
	freshness: SnapshotFreshness;
	posts: YouTubePost[];
	/** The newest video the read found, shown or not: a page lists at most 200. */
	postsThrough: string | null;
};

export type YouTubeFilters = {
	topic: TopicFilter;
	/** A channel's `channelId`, or all. */
	channel: string;
	sort: "views" | "newest";
};

export const DEFAULT_YOUTUBE_FILTERS: YouTubeFilters = {
	topic: "all",
	channel: "all",
	sort: "views",
};

export function selectYouTubePosts(
	posts: readonly YouTubePost[],
	{ topic, channel, sort }: YouTubeFilters,
): YouTubePost[] {
	return posts
		.filter(
			(post) =>
				matchesTopic(post.topic, topic) &&
				(channel === "all" || post.channelId === channel),
		)
		.sort((a, b) =>
			sort === "newest"
				? Date.parse(b.postedAt) - Date.parse(a.postedAt)
				: (b.views ?? -1) - (a.views ?? -1) || a.id.localeCompare(b.id),
		);
}

export type ChannelCount = {
	id: string;
	name: string;
	url: string | null;
	avatar?: string;
	count: number;
};

/** The channels these videos come from, most videos first, named as their newest video names them. */
export function channelCounts(posts: readonly YouTubePost[]): ChannelCount[] {
	const channels = new Map<string, ChannelCount & { latest: number }>();
	for (const post of posts) {
		const posted = Date.parse(post.postedAt);
		const known = channels.get(post.channelId);
		if (!known) {
			channels.set(post.channelId, {
				id: post.channelId,
				name: post.channel,
				url: post.channelUrl,
				avatar: post.avatar,
				count: 1,
				latest: posted,
			});
			continue;
		}
		known.count += 1;
		if (posted > known.latest) {
			known.latest = posted;
			known.name = post.channel;
			known.url = post.channelUrl ?? known.url;
		}
	}
	return (
		[...channels.values()]
			.map(({ latest: _latest, ...channel }) => channel)
			// By code unit, not localeCompare: Node and browsers order Chinese names differently.
			.sort((a, b) => b.count - a.count || (a.name < b.name ? -1 : 1))
	);
}
