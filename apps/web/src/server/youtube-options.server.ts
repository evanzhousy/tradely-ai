import { z } from "zod";

import type {
	YouTubePost,
	YouTubeSnapshot,
} from "@/features/options-traders/youtube-model";
import { plainText, rowSchema } from "./notion.server";
import {
	type AuthorRow,
	checkProperties,
	createSkipLog,
	languageOf,
	latestMoment,
	momentTime,
	type PostsStore,
	type PropertyName,
	postIdOf,
	topicOf,
	youtubeChannelUrl,
} from "./tradely-posts.server";

/**
 * The YouTube videos in Tradely Posts from the 30 days that end on the newest one, most viewed first.
 * `Text` is empty for YouTube on purpose, so the read neither asks for it nor needs it. One unfinished
 * or mistyped row stays off the page and is logged; a changed property still fails the read.
 */

const WINDOW_DAYS = 30;
/** More than a reader will scroll, and it keeps the feed small. */
const MAX_POSTS = 200;

/** The properties the YouTube read uses; each is checked before any row is read. */
const FIELDS = [
	"Source",
	"Hidden",
	"Post ID",
	"Post URL",
	"Title",
	"Summary",
	"Author",
	"Author handle",
	"Avatar URL",
	"Posted at",
	"Ingested at",
	"Metrics captured at",
	"Language",
	"Topic",
	"Views",
	"Likes",
	"Tickers",
	"Structure",
	"Bias",
] as const satisfies readonly PropertyName[];

/** A watch, short, live or youtu.be link; the 11-character video id is the only part kept. */
const YOUTUBE_VIDEO_URL =
	/^https:\/\/(?:(?:www\.|m\.)?youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[?&#/].*)?$/;

/** YouTube's own image host; Tradely's avatar route fetches it, and the page never loads it from YouTube. */
const AVATAR_HOST = "yt3.ggpht.com";

const moment = z.union([z.iso.datetime({ offset: true }), z.iso.date()]);
const metric = z.number().int().nonnegative().nullable();

const postSchema = z.object({
	id: z.string().regex(/^[A-Za-z0-9_-]{11}$/),
	url: z.url(),
	channel: z.string().trim().min(1).max(100),
	channelId: z.string().trim().min(1).max(100),
	channelUrl: z.url().nullable(),
	title: z.string().trim().min(1).max(300),
	summary: z.string().trim().min(1).max(500),
	postedAt: moment,
	views: metric,
	likes: metric,
	metricsCapturedAt: moment.nullable(),
	language: z.string().regex(/^(?:[a-z]{2,3}|other)$/),
	topic: z.enum(["technicals", "fundamentals", "options_flow"]).nullable(),
	tickers: z.array(z.string().min(1).max(30)).max(30),
	structure: z.string().max(100),
});

const toDay = (time: number) => Math.floor(time / 86_400_000);

export type YouTubeRead = {
	posts: YouTubePost[];
	authors: AuthorRow[];
	/** The newest `Posted at` of every video this read accepted, which the page shows as "posts through". */
	through: string | null;
	/** The newest `Ingested at`: when the collector last wrote a row this read saw. */
	sourceUpdatedAt: string | null;
};

/** `store` and `now` can be replaced to exercise a read without a real store. */
export function createYouTubeReader(
	store: PostsStore,
	now: () => number = Date.now,
) {
	return async (signal: AbortSignal): Promise<YouTubeRead> => {
		const { rows, from } = await store(signal)({
			source: "YouTube",
			windowDays: WINDOW_DAYS,
			now: now(),
			fields: FIELDS,
			sort: { property: "Views", direction: "descending" },
		});

		const log = createSkipLog("YouTube options");
		const posts = new Map<string, YouTubePost>();
		const authors: AuthorRow[] = [];
		const ingested: string[] = [];
		for (const row of rows) {
			const page = rowSchema.parse(row);
			if (page.in_trash || page.archived || page.is_archived) continue;
			const p = page.properties;
			checkProperties(p, FIELDS);
			if (p.Hidden?.checkbox || p.Source?.select?.name !== "YouTube") continue;

			const rawId = plainText(p["Post ID"]);
			const match = p["Post URL"]?.url?.match(YOUTUBE_VIDEO_URL);
			// The id in the link and the Post ID must agree.
			if (!match?.[1] || postIdOf(rawId, "youtube") !== match[1]) {
				log.skip("invalid_post_identity", rawId);
				continue;
			}
			const id = match[1];
			const channel = plainText(p.Author).trim();
			const channelId = plainText(p["Author handle"]).trim() || channel;
			const capturedAt = p["Ingested at"]?.date?.start ?? null;
			const parsed = postSchema.safeParse({
				id,
				// One canonical link: no playlist, timestamp or tracking parameters.
				url: `https://www.youtube.com/watch?v=${id}`,
				channel,
				channelId,
				channelUrl: youtubeChannelUrl(channelId),
				title: plainText(p.Title),
				summary: plainText(p.Summary),
				postedAt: p["Posted at"]?.date?.start,
				views: p.Views?.number ?? null,
				likes: p.Likes?.number ?? null,
				metricsCapturedAt: p["Metrics captured at"]?.date?.start ?? null,
				language: languageOf(p.Language?.select?.name),
				topic: topicOf(p.Topic?.select?.name),
				tickers: p.Tickers?.multi_select?.map((option) => option.name) ?? [],
				structure: p.Structure?.select?.name ?? "",
			});
			if (!parsed.success) {
				log.skip("invalid_fields", rawId);
				continue;
			}
			const post = parsed.data;

			const posted = momentTime(post.postedAt) ?? 0;
			const read = momentTime(post.metricsCapturedAt);
			const ingestedAt = momentTime(capturedAt);
			// A number needs the date it was read, and neither that date nor the collector's can precede the video.
			if (
				posted > now() ||
				posted < Date.parse(from) ||
				((post.views !== null || post.likes !== null) && read === null) ||
				(read !== null && (read > now() || toDay(read) < toDay(posted))) ||
				(ingestedAt !== null && toDay(ingestedAt) < toDay(posted))
			) {
				log.skip("invalid_post_times", rawId);
				continue;
			}
			if (posts.has(post.id)) {
				log.skip("duplicate", rawId);
				continue;
			}
			posts.set(post.id, post);
			if (capturedAt) ingested.push(capturedAt);
			const avatar = p["Avatar URL"]?.url ?? "";
			authors.push({
				postId: post.id,
				platform: "youtube.com",
				handle: post.channelId,
				name: post.channel,
				avatarSource:
					URL.canParse(avatar) && new URL(avatar).hostname === AVATAR_HOST
						? avatar
						: null,
				language: post.language,
				topic: post.topic,
				postedAt: new Date(posted).toISOString(),
				views: post.views,
				likes: post.likes,
				bias: p.Bias?.select?.name ?? "",
			});
		}
		log.report();
		const accepted = [...posts.values()];
		return {
			posts: accepted,
			authors,
			through: latestMoment(accepted.map((post) => post.postedAt)),
			sourceUpdatedAt: latestMoment(ingested),
		};
	};
}

/**
 * The store is the only record here, so a read replaces the snapshot: hiding a row takes the video off
 * the page. Videos keep the store's order, most viewed first.
 */
export function youtubeSnapshot(
	read: YouTubeRead,
	syncedAt: string,
): YouTubeSnapshot {
	return {
		version: 1,
		freshness: {
			dataSyncedAt: syncedAt,
			sourceUpdatedAt: read.sourceUpdatedAt,
			lastAttemptedAt: syncedAt,
			status: "success",
		},
		posts: read.posts.slice(0, MAX_POSTS),
		postsThrough: read.through,
	};
}
