import { getTweet } from "react-tweet/api";
import { z } from "zod";

import savedEmbeds from "@/features/options-traders/data/x-embeds.json";
import {
	embeddedPosts,
	type LiveSnapshot,
	type PostSnapshot,
	type SavedPost,
	topPostsByViews,
} from "@/features/options-traders/model";
import {
	savedProfiles,
	savedSnapshot,
} from "@/features/options-traders/saved-data";
import {
	createNotionClient,
	createSnapshotFeed,
	plainText,
	rowSchema,
} from "./notion.server";
import { createRedditReader } from "./reddit-options.server";
import {
	type AuthorRow,
	buildTraders,
	checkProperties,
	createSkipLog,
	languageOf,
	latestMoment,
	momentTime,
	type PropertyName,
	postIdOf,
	queryPosts,
	topicOf,
	traderKey,
	windowStart,
} from "./tradely-posts.server";

/**
 * The X posts in Tradely Posts from the last 21 days, and the traders who wrote them on X and, over
 * Reddit's 30 days, on Reddit. A read takes two schema checks and about 14 paged requests.
 */

const READ_TIMEOUT_MS = 60_000;
/** The same window the saved snapshot keeps, so both look alike. */
const WINDOW_DAYS = 21;

/** The properties the X read uses; each is checked against Notion before any row is read. */
const FIELDS = [
	"Source",
	"Hidden",
	"Post ID",
	"Post URL",
	"Author",
	"Author handle",
	"Avatar URL",
	"Text",
	"Posted at",
	"Ingested at",
	"Metrics captured at",
	"Batch date",
	"Language",
	"Topic",
	"Tickers",
	"Structure",
	"Bias",
	"Views",
	"Likes",
	"Reposts",
] as const satisfies readonly PropertyName[];

const timestamp = z.iso.datetime({ offset: true });
const moment = z.union([timestamp, z.iso.date()]);
const metric = z.number().int().nonnegative().nullable();

const savedPostSchema = z.object({
	id: z.string().regex(/^\d{15,25}$/),
	handle: z.string().regex(/^[a-zA-Z0-9_]{1,15}$/),
	url: z.url(),
	postedAt: timestamp,
	digestDate: z.iso.date().nullable(),
	capturedAt: moment.nullable(),
	metricsCapturedAt: moment.nullable(),
	text: z
		.string()
		.max(20_000)
		.refine((value) => value.trim().length > 0),
	language: z.string().regex(/^(?:[a-z]{2,3}|other)$/),
	topic: z.enum(["technicals", "fundamentals", "options_flow"]).nullable(),
	tickers: z.array(z.string().min(1).max(30)).max(30),
	structure: z.string().max(100),
	bias: z.string().max(50),
	views: metric,
	likes: metric,
	reposts: metric,
});

const X_POST_URL =
	/^https:\/\/(?:www\.)?(?:x\.com|twitter\.com)\/([a-zA-Z0-9_]{1,15})\/status\/(\d{15,25})(?:\?[^#]*)?$/;
/** Only X's own image host: the weekly sync saves a copy, and the page never loads it from X. */
const AVATAR_HOST = "pbs.twimg.com";

const toDay = (time: number) => Math.floor(time / 86_400_000);

export type XRead = {
	posts: SavedPost[];
	authors: AuthorRow[];
	from: string;
	/** The newest `Posted at`, which the page shows as "posts through". */
	through: string | null;
	/** The newest `Ingested at`: when the collector last wrote a row this read saw. */
	sourceUpdatedAt: string | null;
};

/** `request` and `now` can be replaced to exercise a read without a real token. */
export function createXReader(
	token: string,
	request: typeof fetch = fetch,
	now: () => number = Date.now,
) {
	return async (signal: AbortSignal): Promise<XRead> => {
		const client = createNotionClient(token, signal, request, now);
		const from = windowStart(now(), WINDOW_DAYS);
		const rows = await queryPosts(client, {
			source: "X",
			from,
			fields: FIELDS,
			sort: { property: "Posted at", direction: "descending" },
		});

		const log = createSkipLog("Options traders");
		const posts = new Map<string, SavedPost>();
		const authors: AuthorRow[] = [];
		const ingested: string[] = [];
		for (const row of rows) {
			const page = rowSchema.parse(row);
			if (page.in_trash || page.archived || page.is_archived) continue;
			const p = page.properties;
			checkProperties(p, FIELDS);
			if (p.Hidden?.checkbox || p.Source?.select?.name !== "X") continue;

			const rawId = plainText(p["Post ID"]);
			const match = p["Post URL"]?.url?.match(X_POST_URL);
			const handle = plainText(p["Author handle"]).trim().replace(/^@/, "");
			const id = postIdOf(rawId, "x");
			// The id in the link, the Post ID and the author must all agree, or the row can't be attributed.
			if (
				!match?.[1] ||
				!match[2] ||
				match[1].toLowerCase() !== handle.toLowerCase() ||
				id !== match[2]
			) {
				log.skip("invalid_post_identity", rawId);
				continue;
			}
			const text = plainText(p.Text);
			// A reply opens with the person it answers and rarely stands alone as an example.
			if (text.trimStart().startsWith("@")) continue;

			const postedAt = p["Posted at"]?.date?.start;
			const capturedAt = p["Ingested at"]?.date?.start ?? null;
			const metricsCapturedAt = p["Metrics captured at"]?.date?.start ?? null;
			const parsed = savedPostSchema.safeParse({
				id,
				handle,
				url: `https://x.com/${handle}/status/${id}`,
				postedAt,
				digestDate: p["Batch date"]?.date?.start?.slice(0, 10) ?? null,
				capturedAt,
				metricsCapturedAt,
				text,
				language: languageOf(p.Language?.select?.name),
				topic: topicOf(p.Topic?.select?.name),
				tickers: p.Tickers?.multi_select?.map((option) => option.name) ?? [],
				structure: p.Structure?.select?.name ?? "",
				bias: p.Bias?.select?.name ?? "",
				views: p.Views?.number ?? null,
				likes: p.Likes?.number ?? null,
				reposts: p.Reposts?.number ?? null,
			});
			if (!parsed.success) {
				log.skip("invalid_fields", rawId);
				continue;
			}
			const post = parsed.data;
			const posted = Date.parse(post.postedAt);
			const ingestedAt = momentTime(capturedAt);
			const readAt = momentTime(metricsCapturedAt);
			// Nothing is posted in the future or after the collector saw it, and numbers aren't read before the post.
			if (
				posted > now() + 60_000 ||
				posted < Date.parse(from) ||
				(ingestedAt !== null && toDay(ingestedAt) < toDay(posted)) ||
				(readAt !== null && toDay(readAt) < toDay(posted))
			) {
				log.skip("invalid_post_times", rawId);
				continue;
			}
			const existing = posts.get(id);
			if (existing) {
				if (JSON.stringify(existing) !== JSON.stringify(post)) {
					log.skip("conflicting_duplicate", rawId);
				}
				continue;
			}
			posts.set(id, post);
			if (capturedAt) ingested.push(capturedAt);
			const avatar = p["Avatar URL"]?.url ?? "";
			authors.push({
				postId: id,
				platform: "x.com",
				handle,
				name: plainText(p.Author),
				avatarSource:
					URL.canParse(avatar) && new URL(avatar).hostname === AVATAR_HOST
						? avatar
						: null,
				language: post.language,
				topic: post.topic,
				postedAt: post.postedAt,
				views: post.views,
				likes: post.likes,
			});
		}
		log.report();
		const saved = [...posts.values()];
		return {
			posts: saved,
			authors,
			from,
			through: latestMoment(saved.map((post) => post.postedAt)),
			sourceUpdatedAt: latestMoment(ingested),
		};
	};
}

/**
 * Notion is the record for which posts show and what they say. The weekly sync re-reads X's numbers
 * later than the collector does, so a saved post's numbers stay while they were read on a later day.
 * Each author row takes its post's numbers too, so a trader's top views, the most-viewed aside and
 * the order of the cards all read the number the trader's own posts show.
 */
export function withSavedNumbers(saved: PostSnapshot, read: XRead): XRead {
	const savedById = new Map(saved.posts.map((post) => [post.id, post]));
	const posts = read.posts.map((post) => {
		const known = savedById.get(post.id);
		if (
			!known ||
			(known.metricsCapturedAt ?? "").slice(0, 10) <=
				(post.metricsCapturedAt ?? "").slice(0, 10)
		) {
			return post;
		}
		return {
			...post,
			views: known.views,
			likes: known.likes,
			reposts: known.reposts,
			metricsCapturedAt: known.metricsCapturedAt,
		};
	});
	const byId = new Map(posts.map((post) => [post.id, post]));
	const authors = read.authors.map((row) => {
		const post = byId.get(row.postId);
		return post ? { ...row, views: post.views, likes: post.likes } : row;
	});
	return { ...read, posts, authors };
}

export function buildLiveSnapshot(read: XRead, syncedAt: string): PostSnapshot {
	return {
		version: 1,
		digestWindow: {
			from: read.from.slice(0, 10),
			to: (read.through ?? syncedAt).slice(0, 10),
		},
		freshness: {
			dataSyncedAt: syncedAt,
			sourceUpdatedAt: read.sourceUpdatedAt,
			lastAttemptedAt: syncedAt,
			status: "success",
		},
		posts: topPostsByViews(read.posts),
	};
}

/** Avatars are image files in this repository, written by the sync script. */
const savedAvatars = new Map(
	savedProfiles.map((profile) => [traderKey(profile), profile.avatar]),
);

/**
 * The trader list from every author with a visible post, on either platform. The weekly sync saves
 * a copy of an avatar only for authors of saved X posts, so only they carry its source link.
 */
function tradersFor(
	authors: readonly AuthorRow[],
	posts: readonly SavedPost[],
) {
	const withPosts = new Set(posts.map((post) => post.handle.toLowerCase()));
	return buildTraders(authors, (key) => savedAvatars.get(key) ?? null).map(
		({ avatarSource, ...profile }) =>
			avatarSource &&
			profile.platform === "x.com" &&
			withPosts.has(profile.handle.toLowerCase())
				? { ...profile, avatarSource }
				: profile,
	);
}

const EMBED_TIMEOUT_MS = 4000;
const saved = (
	savedEmbeds as unknown as { tweets: NonNullable<LiveSnapshot["embeds"]> }
).tweets;

/**
 * X's own data for each embedded post, so posts the live feed added since the weekly sync show as
 * embeds too. Saved and earlier entries are reused; the rest come from X's syndication endpoint on
 * the server. A post X does not return in time keeps Tradely's card on the page.
 */
async function withEmbeds(
	snapshot: LiveSnapshot,
	previous: LiveSnapshot["embeds"],
): Promise<LiveSnapshot> {
	const entries = await Promise.all(
		embeddedPosts(snapshot.posts).map(async (post) => {
			const known = previous?.[post.id] ?? saved[post.id];
			if (known) return [post.id, known] as const;
			try {
				const tweet = await getTweet(post.id, {
					signal: AbortSignal.timeout(EMBED_TIMEOUT_MS),
				});
				return tweet?.id_str === post.id ? ([post.id, tweet] as const) : null;
			} catch {
				return null;
			}
		}),
	);
	return {
		...snapshot,
		embeds: Object.fromEntries(entries.filter((entry) => entry !== null)),
	};
}

export const optionsTradersFeedResponse = createSnapshotFeed<LiveSnapshot>({
	name: "Options traders",
	saved: savedSnapshot,
	refresh: async (token, lastGood, attemptedAt) => {
		const signal = AbortSignal.timeout(READ_TIMEOUT_MS);
		const read = withSavedNumbers(lastGood, await createXReader(token)(signal));
		// One after the other, so the two reads together stay under Notion's request rate.
		const reddit = await createRedditReader(token)(signal);
		const snapshot = buildLiveSnapshot(read, attemptedAt);
		return withEmbeds(
			{
				...snapshot,
				profiles: tradersFor(
					[...read.authors, ...reddit.authors],
					snapshot.posts,
				),
			},
			lastGood.embeds,
		);
	},
});
