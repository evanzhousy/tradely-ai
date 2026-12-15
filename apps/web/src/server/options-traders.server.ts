import { z } from "zod";

import type {
	PostSnapshot,
	SavedPost,
	TraderProfile,
} from "@/features/options-traders/model";
import { topPostsByViews } from "@/features/options-traders/model";
import { createNotionClient, plainText, rowSchema } from "./notion.server";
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
} from "./tradely-posts.server";

/**
 * The X posts in Tradely Posts from the 21 days that end on the newest one, and the traders who
 * wrote them. A read takes a schema check, one query for the newest post and about 12 paged requests.
 */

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
/** Only X's own image host; Tradely's avatar route fetches it, and the page never loads it from X. */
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
		const { rows, from } = await queryPosts(client, {
			source: "X",
			windowDays: WINDOW_DAYS,
			now: now(),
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
		postsThrough: read.through,
	};
}

/**
 * The trader list from every author with a visible post, on either platform. `avatarOf` gives the
 * picture a page may show for a trader, or null to show their initial.
 */
export function tradersFor(
	authors: readonly AuthorRow[],
	avatarOf: (
		profile: TraderProfile & { avatarSource?: string },
	) => string | null,
): TraderProfile[] {
	return buildTraders(authors, () => null).map(
		({ avatarSource, ...profile }) => ({
			...profile,
			avatar: avatarOf({
				...profile,
				...(avatarSource ? { avatarSource } : {}),
			}),
		}),
	);
}
