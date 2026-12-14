import {
	matchesTopic,
	type PostTopic,
	type SnapshotFreshness,
	type TopicFilter,
	type TraderProfile,
} from "./model";

/**
 * A public Reddit post: its title and link, numbers with the date they were read, and our own summary.
 * `score` is the post's Likes in Tradely Posts (its upvotes) and `comments` its Replies.
 */
export type RedditPost = {
	id: string;
	url: string;
	subreddit: string;
	author: string;
	title: string;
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

/**
 * The people who wrote these posts, one card each, in alphabetical order: they are pseudonymous
 * users, not a ranking. Reddit gives no avatar or follower count, so a card shows neither.
 */
export function redditContributors(
	posts: readonly RedditPost[],
): TraderProfile[] {
	const byAuthor = new Map<string, RedditPost[]>();
	for (const post of posts) {
		const key = post.author.toLowerCase();
		byAuthor.set(key, [...(byAuthor.get(key) ?? []), post]);
	}
	return [...byAuthor.values()]
		.flatMap((authored) => {
			const newest = [...authored].sort(
				(a, b) => Date.parse(b.postedAt) - Date.parse(a.postedAt),
			);
			const latest = newest[0];
			if (!latest) return [];
			const scores = authored.flatMap((post) =>
				post.score === null ? [] : [post.score],
			);
			return [
				{
					platform: "reddit.com" as const,
					handle: latest.author,
					name: latest.author,
					profileUrl: `https://www.reddit.com/user/${latest.author}/`,
					avatar: null,
					languages: [...new Set(authored.map((post) => post.language))].sort(),
					topics: [
						...new Set(
							authored.flatMap((post) => (post.topic ? [post.topic] : [])),
						),
					],
					postCount: authored.length,
					latestPostedAt: latest.postedAt,
					topViews: null,
					topLikes: scores.length > 0 ? Math.max(...scores) : null,
				},
			];
		})
		.sort((a, b) => a.handle.localeCompare(b.handle));
}
