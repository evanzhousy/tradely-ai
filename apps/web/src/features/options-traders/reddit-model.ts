import {
	matchesTopic,
	type PostPicture,
	type PostTopic,
	type SnapshotFreshness,
	type TopicFilter,
} from "./model";
import type { Translation } from "./translation";

/**
 * A public Reddit post: its title and link, numbers with the date they were read, and our own summary.
 * `score` is the post's Likes in Tradely Posts (its upvotes) and `comments` its Replies.
 */
export type RedditPost = {
	id: string;
	/** The size of the post's first picture, which Tradely's own route serves; absent when it has none. */
	picture?: PostPicture;
	url: string;
	subreddit: string;
	author: string;
	title: string;
	/** The title in the reader's language; absent when it has none. */
	translation?: Translation;
	/** Tradely's Chinese summary; a page gets it only when it is read in Chinese. */
	summary?: string;
	postedAt: string;
	score: number | null;
	comments: number | null;
	metricsCapturedAt: string | null;
	/** The post's language, not the summary's. */
	language: string;
	topic: PostTopic | null;
	tickers: string[];
	structure: string;
};

export type RedditSnapshot = {
	version: 1;
	freshness: SnapshotFreshness;
	posts: RedditPost[];
	/** The newest post the read found, shown or not: a page lists at most 200. */
	postsThrough: string | null;
};

export type RedditFilters = {
	topic: TopicFilter;
	subreddit: string;
	sort: "score" | "newest";
};

export const DEFAULT_REDDIT_FILTERS: RedditFilters = {
	topic: "all",
	subreddit: "all",
	sort: "score",
};

export function selectRedditPosts(
	posts: readonly RedditPost[],
	{ topic, subreddit, sort }: RedditFilters,
): RedditPost[] {
	return posts
		.filter(
			(post) =>
				matchesTopic(post.topic, topic) &&
				(subreddit === "all" || post.subreddit === subreddit),
		)
		.sort((a, b) =>
			sort === "newest"
				? Date.parse(b.postedAt) - Date.parse(a.postedAt)
				: (b.score ?? -1) - (a.score ?? -1) || a.id.localeCompare(b.id),
		);
}

/** The subreddits these posts come from, most posts first. */
export function subredditCounts(
	posts: readonly RedditPost[],
): { name: string; count: number }[] {
	const counts = new Map<string, number>();
	for (const post of posts) {
		counts.set(post.subreddit, (counts.get(post.subreddit) ?? 0) + 1);
	}
	return [...counts]
		.map(([name, count]) => ({ name, count }))
		.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}
