import "@tanstack/react-start/server-only";
import { createDb, tradelyPost } from "@tradely/db";
import { env } from "@tradely/env/server";
import { and, arrayContains, desc, eq, gte, lt, or, sql } from "drizzle-orm";

import {
	FEED_STEP,
	type FeedPost,
	OLDER_MAX_DAYS,
	type OlderPostsPage,
	type OlderPostsRequest,
	type PostAuthor,
	previewText,
	toFeedPost,
} from "@/features/options-traders/feed-model";
import { loadTradersPage } from "./options-traders-store.server";
import { readTranslations, translatedInto } from "./post-translations.server";
import {
	languageOf,
	pictureOf,
	postIdOf,
	topicOf,
} from "./tradely-posts.server";

/**
 * Older X posts for the home feed's "Show older posts", newest first, straight from Tradely Posts in
 * Neon. Each row gets the X reader's own checks: the link, the Post ID and the author must agree, and
 * a reply is left out. A trader's picture shows only when the store's read knows it.
 */

const X_POST_URL =
	/^https:\/\/(?:www\.)?(?:x\.com|twitter\.com)\/([a-zA-Z0-9_]{1,15})\/status\/(\d{15,25})(?:\?[^#]*)?$/;
/** Rows read for one page; some fail the checks, so a page reads a few more than it shows. */
const ROWS_PER_PAGE = FEED_STEP + 10;

const TOPIC_NAMES = {
	fundamentals: "Fundamentals",
	technicals: "Technicals",
	options_flow: "Options Flow",
} as const;

const EMPTY: OlderPostsPage = { posts: [], authors: [], next: null };

export async function olderPosts(
	request: OlderPostsRequest,
	now = Date.now(),
): Promise<OlderPostsPage> {
	const neon =
		env.DATABASE_URL && (env.TRADELY_POSTS_STORE ?? "neon") === "neon";
	if (!neon) return EMPTY;
	const before = new Date(request.before.postedAt);
	const beforeId = `x:${request.before.id}`;
	const ticker = request.ticker?.toUpperCase().replace(/^\$/u, "") ?? null;
	const inLanguages = request.languages
		? sql`coalesce(${tradelyPost.language}, 'other') in (${sql.join(
				request.languages.map((language) => sql`${language}`),
				sql`, `,
			)})`
		: undefined;
	const translated =
		inLanguages && request.orTranslated
			? await translatedInto(request.locale)
			: null;
	const rows = await createDb()
		.select()
		.from(tradelyPost)
		.where(
			and(
				eq(tradelyPost.source, "X"),
				eq(tradelyPost.hidden, false),
				gte(tradelyPost.postedAt, new Date(now - OLDER_MAX_DAYS * 86_400_000)),
				or(
					lt(tradelyPost.postedAt, before),
					and(
						eq(tradelyPost.postedAt, before),
						lt(tradelyPost.postId, beforeId),
					),
				),
				ticker
					? sql`(${arrayContains(tradelyPost.tickers, [ticker])} or ${arrayContains(tradelyPost.tickers, [`$${ticker}`])})`
					: undefined,
				request.kind ? eq(tradelyPost.structure, request.kind) : undefined,
				request.topic
					? eq(tradelyPost.topic, TOPIC_NAMES[request.topic])
					: undefined,
				translated ? or(inLanguages, translated) : inLanguages,
			),
		)
		.orderBy(desc(tradelyPost.postedAt), desc(tradelyPost.postId))
		.limit(ROWS_PER_PAGE);

	const ready = await loadTradersPage();
	const avatars = new Map(
		ready.state === "ready"
			? (ready.snapshot.profiles ?? [])
					.filter((profile) => profile.platform === "x.com")
					.map((profile) => [profile.handle.toLowerCase(), profile.avatar])
			: [],
	);

	const posts: FeedPost[] = [];
	const authors = new Map<string, PostAuthor>();
	let last: (typeof rows)[number] | undefined;
	for (const row of rows) {
		if (posts.length === FEED_STEP) break;
		last = row;
		if (!row.postedAt || !row.postUrl) continue;
		const handle = row.authorHandle.trim().replace(/^@/u, "");
		const id = postIdOf(row.postId, "x");
		const match = row.postUrl.match(X_POST_URL);
		if (
			!id ||
			match?.[1]?.toLowerCase() !== handle.toLowerCase() ||
			match?.[2] !== id
		)
			continue;
		const text = row.text ?? "";
		if (!text.trim() || text.trimStart().startsWith("@")) continue;
		posts.push(
			toFeedPost({
				id,
				picture: pictureOf(row),
				handle,
				url: `https://x.com/${handle}/status/${id}`,
				postedAt: row.postedAt.toISOString(),
				digestDate: null,
				capturedAt: null,
				metricsCapturedAt: null,
				text,
				language: languageOf(row.language),
				topic: topicOf(row.topic),
				tickers: row.tickers.map((value) =>
					value.toUpperCase().replace(/^\$/u, ""),
				),
				structure: row.structure ?? "",
				bias: row.bias ?? "",
				views: row.views,
				likes: row.likes,
				reposts: row.reposts,
			}),
		);
		const key = handle.toLowerCase();
		if (!authors.has(key)) {
			authors.set(key, {
				handle,
				name: row.author.trim() || handle,
				avatar: avatars.get(key) ?? null,
			});
		}
	}
	const translations = await readTranslations(
		posts.map((post) => `x:${post.id}`),
		request.locale,
	).catch(() => new Map<string, string>());
	const full = rows.length === ROWS_PER_PAGE || posts.length === FEED_STEP;
	return {
		posts: posts.map((post) => {
			const whole = translations.get(`x:${post.id}`);
			if (!whole) return post;
			const text = previewText(whole);
			return {
				...post,
				translation: {
					locale: request.locale,
					text,
					truncated: text !== whole,
				},
			};
		}),
		authors: [...authors.values()],
		next:
			full && last?.postedAt
				? {
						postedAt: last.postedAt.toISOString(),
						id: postIdOf(last.postId, "x") ?? "",
					}
				: null,
	};
}
