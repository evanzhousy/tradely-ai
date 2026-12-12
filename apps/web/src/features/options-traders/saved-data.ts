import posts from "./data/posts.json";
import profiles from "./data/profiles.json";
import {
	formatHandle,
	mostViewedTraders,
	PLATFORMS,
	type PostSnapshot,
	type SavedPost,
	type TraderProfile,
} from "./model";

/**
 * Written by `scripts/sync-options-traders.ts`, which validates both against their source. Files
 * saved before Tradely Posts lack a trader's posts and a post's topic, and list YouTube channels;
 * they are brought into today's shape here until the weekly sync rewrites them.
 */
type SavedFile<T> = Partial<T> & Record<string, unknown>;

export const savedProfiles: TraderProfile[] = (
	profiles as unknown as SavedFile<TraderProfile>[]
).flatMap((profile) =>
	PLATFORMS.some((platform) => platform.id === profile.platform)
		? [
				{
					...(profile as TraderProfile),
					languages: (profile.languages ?? []).map((language) =>
						language === "und" ? "other" : language,
					),
					topics: profile.topics ?? [],
					postCount: profile.postCount ?? 0,
					latestPostedAt: profile.latestPostedAt ?? "",
					topViews: profile.topViews ?? null,
					topLikes: profile.topLikes ?? null,
				},
			]
		: [],
);

const snapshot = posts as unknown as PostSnapshot & {
	posts: SavedFile<SavedPost>[];
};
export const savedSnapshot: PostSnapshot = {
	...snapshot,
	posts: snapshot.posts.map((post) => ({
		...(post as SavedPost),
		language: post.language === "und" ? "other" : (post.language ?? "other"),
		topic: post.topic ?? null,
	})),
};

/** The first screen's short list, so structured data lists only what is on screen. */
export const directoryListItems = () =>
	mostViewedTraders(savedProfiles).map((profile) => ({
		name: `${profile.name} (${formatHandle(profile)})`,
		url: profile.profileUrl,
	}));
