import { z } from "zod";

import savedPosts from "@/features/options-traders/data/reddit-posts.json";
import type {
	RedditPost,
	RedditSnapshot,
} from "@/features/options-traders/reddit-model";
import {
	createNotionClient,
	createSnapshotFeed,
	plainText,
	rowSchema,
} from "./notion.server";
import {
	type AuthorRow,
	checkProperties,
	createSkipLog,
	languageOf,
	latestMoment,
	momentTime,
	type PropertyName,
	postIdOf,
	queryPosts,
	topicOf,
	windowStart,
} from "./tradely-posts.server";

/**
 * The Reddit posts in Tradely Posts from the last 30 days, most liked first. One unfinished or
 * mistyped row stays off the page and is logged; a changed property still fails the read, because
 * then every row would look unfinished and the whole list would vanish.
 */

const READ_TIMEOUT_MS = 30_000;
const WINDOW_DAYS = 30;
/** More than a reader will scroll, and it keeps the feed small. */
const MAX_POSTS = 200;

/** The properties the Reddit read uses; each is checked against Notion before any row is read. */
const FIELDS = [
	"Source",
	"Hidden",
	"Post ID",
	"Post URL",
	"Title",
	"Summary",
	"Subreddit",
	"Author",
	"Author handle",
	"Posted at",
	"Ingested at",
	"Metrics captured at",
	"Language",
	"Topic",
	"Likes",
	"Replies",
	"Tickers",
	"Structure",
] as const satisfies readonly PropertyName[];

const REDDIT_POST_URL =
	/^https:\/\/(?:www\.|old\.|new\.)?reddit\.com\/r\/([A-Za-z0-9_]{2,21})\/comments\/([a-z0-9]{3,12})(?:\/[^?#]*)?(?:[?#].*)?$/;

const moment = z.union([z.iso.datetime({ offset: true }), z.iso.date()]);
const metric = z.number().int().nonnegative().nullable();

/** Rejects a deleted author (`[deleted]`) along with anything else Reddit would not accept as a name. */
const postSchema = z.object({
	id: z.string(),
	url: z.url(),
	subreddit: z.string(),
	author: z.string().regex(/^[A-Za-z0-9_-]{3,20}$/),
	title: z.string().trim().min(1).max(300),
	summary: z.string().trim().min(1).max(500),
	postedAt: moment,
	score: metric,
	comments: metric,
	metricsCapturedAt: moment.nullable(),
	language: z.string().regex(/^(?:[a-z]{2,3}|other)$/),
	topic: z.enum(["technicals", "fundamentals", "options_flow"]).nullable(),
	tickers: z.array(z.string().min(1).max(30)).max(30),
	structure: z.string().max(100),
});

const toDay = (time: number) => Math.floor(time / 86_400_000);

export type RedditRead = {
	posts: RedditPost[];
	authors: AuthorRow[];
	/** The newest `Ingested at`: when the collector last wrote a row this read saw. */
	sourceUpdatedAt: string | null;
};

/** `request` and `now` can be replaced to exercise a read without a real token. */
export function createRedditReader(
	token: string,
	request: typeof fetch = fetch,
	now: () => number = Date.now,
) {
	return async (signal: AbortSignal): Promise<RedditRead> => {
		const client = createNotionClient(token, signal, request, now);
		const from = windowStart(now(), WINDOW_DAYS);
		const rows = await queryPosts(client, {
			source: "Reddit",
			from,
			fields: FIELDS,
			sort: { property: "Likes", direction: "descending" },
		});

		const log = createSkipLog("Reddit options");
		const posts = new Map<string, RedditPost>();
		const authors: AuthorRow[] = [];
		const ingested: string[] = [];
		for (const row of rows) {
			const page = rowSchema.parse(row);
			if (page.in_trash || page.archived || page.is_archived) continue;
			const p = page.properties;
			checkProperties(p, FIELDS);
			if (p.Hidden?.checkbox || p.Source?.select?.name !== "Reddit") continue;

			const rawId = plainText(p["Post ID"]);
			const match = p["Post URL"]?.url?.match(REDDIT_POST_URL);
			const subreddit = plainText(p.Subreddit).trim().replace(/^r\//, "");
			// The id in the link, the Post ID and the subreddit must all agree.
			if (
				!match?.[1] ||
				!match[2] ||
				match[1].toLowerCase() !== subreddit.toLowerCase() ||
				postIdOf(rawId, "reddit") !== match[2]
			) {
				log.skip("invalid_post_identity", rawId);
				continue;
			}
			const author = (plainText(p["Author handle"]) || plainText(p.Author))
				.trim()
				.replace(/^u\//, "");
			const capturedAt = p["Ingested at"]?.date?.start ?? null;
			const parsed = postSchema.safeParse({
				id: match[2],
				// One canonical link: no tracking parameters, and never a mirror of the site.
				url: `https://www.reddit.com/r/${match[1]}/comments/${match[2]}/`,
				subreddit: match[1],
				author,
				title: plainText(p.Title),
				summary: plainText(p.Summary),
				postedAt: p["Posted at"]?.date?.start,
				score: p.Likes?.number ?? null,
				comments: p.Replies?.number ?? null,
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
			// A number needs the date it was read, and neither that date nor the collector's can precede the post.
			if (
				posted > now() ||
				posted < Date.parse(from) ||
				((post.score !== null || post.comments !== null) && read === null) ||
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
			authors.push({
				platform: "reddit.com",
				handle: post.author,
				name: plainText(p.Author).trim() || post.author,
				avatarSource: null,
				language: post.language,
				topic: post.topic,
				postedAt: new Date(posted).toISOString(),
				views: null,
				likes: post.score,
			});
		}
		log.report();
		return {
			posts: [...posts.values()],
			authors,
			sourceUpdatedAt: latestMoment(ingested),
		};
	};
}

/**
 * Notion is the only record here, so a read replaces the snapshot: hiding a row takes the post off
 * the page. Posts keep Notion's order, most liked first.
 */
export function redditSnapshot(
	read: RedditRead,
	syncedAt: string,
): RedditSnapshot {
	return {
		version: 1,
		freshness: {
			dataSyncedAt: syncedAt,
			sourceUpdatedAt: read.sourceUpdatedAt,
			lastAttemptedAt: syncedAt,
			status: "success",
		},
		posts: read.posts.slice(0, MAX_POSTS),
	};
}

export const redditOptionsFeedResponse = createSnapshotFeed({
	name: "Reddit options",
	// The saved file keeps its earlier shape until the weekly sync rewrites it.
	saved: savedPosts as unknown as RedditSnapshot,
	refresh: async (token, _lastGood, attemptedAt) =>
		redditSnapshot(
			await createRedditReader(token)(AbortSignal.timeout(READ_TIMEOUT_MS)),
			attemptedAt,
		),
});
