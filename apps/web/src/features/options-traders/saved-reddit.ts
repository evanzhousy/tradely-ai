import redditPosts from "./data/reddit-posts.json";
import type { RedditPost, RedditSnapshot } from "./reddit-model";

/**
 * Written by `scripts/sync-options-traders.ts`. A file saved before Tradely Posts has no language
 * or topic on its posts; they are filled here until the weekly sync rewrites it.
 */
const saved = redditPosts as unknown as RedditSnapshot & {
	posts: (Partial<RedditPost> & Record<string, unknown>)[];
};
export const savedRedditSnapshot: RedditSnapshot = {
	...saved,
	posts: saved.posts.map((post) => ({
		...(post as RedditPost),
		language: post.language ?? "other",
		topic: post.topic ?? null,
	})),
};
