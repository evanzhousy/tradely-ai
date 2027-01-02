import "@tanstack/react-start/server-only";
import { createDb, tradelyPost, tradelyPostTranslation } from "@tradely/db";
import { env } from "@tradely/env/server";
import { getCache } from "@vercel/functions";
import {
	and,
	desc,
	eq,
	gte,
	inArray,
	max,
	ne,
	notExists,
	sql,
} from "drizzle-orm";
import { z } from "zod";

import { fullText, previewText } from "@/features/options-traders/feed-model";
import {
	TRANSLATION_LOCALES,
	type Translation,
} from "@/features/options-traders/translation";
import type { Locale } from "@/i18n/messages";
import { changedPartsCache, dayPart } from "./changed-parts-cache.server";
import { translatePost } from "./translate-post.server";

/**
 * Posts in the reader's language. Each new post is translated once, when a collector says it has
 * saved posts or, failing that, by the hourly job, and kept in
 * Neon (`tradely_post_translation`); visitors never start a translation, so traffic doesn't change
 * what it costs. A page reads the translations from memory or the Runtime Cache. Without the table,
 * or a translation, a page shows the post as written: nothing here can take a page down.
 */

/** How far back posts are translated: the longest window a page opens on. */
const TRANSLATE_DAYS = 30;
/** The most translations one run starts, newest posts first; the rest wait for the next. */
const MAX_PER_RUN = 200;
const CONCURRENCY = 8;
const RUN_MS = 90_000;
/** Failures that end a run: the service is down, out of credit or over its rate. */
const MAX_ERRORS = 3;

const cache = getCache({ namespace: "tradely" });
const bookCaches = new Map(
	TRANSLATION_LOCALES.map((locale) => [
		locale,
		changedPartsCache(`options-traders/translations/v2/${locale}`),
	]),
);
const RUNNING_KEY = "options-traders/translating/v1";
/** The most one language's translations take in memory and in the Runtime Cache. */
const MAX_BOOK_BYTES = 1_900_000;
/** How long an instance uses its copy before it looks for a newer one. */
const BOOK_FRESH_MS = 2 * 60_000;
/** How long a visit waits for Neon when the cache has lost some of the translations. */
const REREAD_WAIT_MS = 2_000;
/** How long after that failed the next visit asks Neon again. Every visit still asks the cache. */
const REREAD_RETRY_MS = 10_000;

/** Translations by post ID as stored (`x:<id>`), each as a card first shows it. */
type Book = Record<string, { text: string; truncated: boolean }>;
const bookSchema = z.record(
	z.string(),
	z.object({ text: z.string(), truncated: z.boolean() }),
);
/** Each language's copy: when Neon was read for it, and when it was last checked against the cache. */
const books = new Map<Locale, { book: Book; readAt: number; at: number }>();

/** The words a translation is made from: all of an X post, or a Reddit post's or a video's title. */
const sourceText = sql<string>`case when ${tradelyPost.source} = 'X' then ${tradelyPost.text} else ${tradelyPost.title} end`;
const sourceHash = sql<string>`md5(${sourceText})`;
/** A translation of the post's words as they are now. */
const isCurrent = eq(tradelyPostTranslation.sourceHash, sourceHash);

const neonConfigured = () =>
	Boolean(env.DATABASE_URL) && (env.TRADELY_POSTS_STORE ?? "neon") === "neon";

/** Whether the database has the table yet. A no is asked again after five minutes. */
let table: { exists: boolean; at: number } | undefined;
async function hasTable(): Promise<boolean> {
	if (!neonConfigured()) return false;
	if (table && (table.exists || Date.now() - table.at < 5 * 60_000)) {
		return table.exists;
	}
	try {
		const { rows } = await createDb().execute<{ found: boolean }>(
			sql`select to_regclass('tradely_post_translation') is not null as found`,
		);
		table = { exists: rows[0]?.found === true, at: Date.now() };
		return table.exists;
	} catch {
		return false;
	}
}

const windowStart = () => new Date(Date.now() - TRANSLATE_DAYS * 86_400_000);

/**
 * Reads one language's translations from Neon into memory and the Runtime Cache, where each day's are
 * a part of their own, so only days with a new, changed or removed translation are written.
 */
async function loadBook(locale: Locale) {
	const readAt = Date.now();
	const rows = await createDb()
		.select({
			postId: tradelyPost.postId,
			postedAt: tradelyPost.postedAt,
			source: tradelyPost.source,
			text: tradelyPostTranslation.text,
		})
		.from(tradelyPostTranslation)
		.innerJoin(
			tradelyPost,
			and(eq(tradelyPost.postId, tradelyPostTranslation.postId), isCurrent),
		)
		.where(
			and(
				eq(tradelyPostTranslation.locale, locale),
				ne(tradelyPostTranslation.text, ""),
				eq(tradelyPost.hidden, false),
				gte(tradelyPost.postedAt, windowStart()),
			),
		)
		.orderBy(desc(tradelyPost.postedAt), tradelyPost.postId);
	const book: Book = {};
	const days: Record<string, Book> = {};
	let bytes = 0;
	for (const row of rows) {
		const text = row.source === "X" ? previewText(row.text) : row.text;
		// Newest first, so what doesn't fit in the cache is the oldest.
		bytes += Buffer.byteLength(row.postId) + Buffer.byteLength(text) + 60;
		if (bytes > MAX_BOOK_BYTES || !row.postedAt) break;
		const entry = { text, truncated: text !== row.text };
		book[row.postId] = entry;
		const day = dayPart(row.postedAt);
		days[day] ??= {};
		days[day][row.postId] = entry;
	}
	if ((books.get(locale)?.readAt ?? 0) <= readAt)
		books.set(locale, { book, readAt, at: Date.now() });
	await bookCaches.get(locale)?.save([readAt, 0], null, days);
}

const rereads = new Map<Locale, Promise<boolean>>();
/** When a visit last went without Neon, so an outage doesn't slow every visit after it. */
const rereadMissedAt = new Map<Locale, number>();

/** Reads the translations from Neon for a visit, which waits two seconds at most. Null when it can't. */
async function rereadBook(locale: Locale): Promise<Book | null> {
	if (Date.now() - (rereadMissedAt.get(locale) ?? 0) < REREAD_RETRY_MS)
		return null;
	const reread =
		rereads.get(locale) ??
		(async () => {
			try {
				if (!(await hasTable())) return false;
				await loadBook(locale);
				return true;
			} catch (error) {
				console.error("Translations not read again", error);
				return false;
			} finally {
				rereads.delete(locale);
			}
		})();
	rereads.set(locale, reread);
	let timer: ReturnType<typeof setTimeout> | undefined;
	const done = await Promise.race([
		reread,
		new Promise<boolean>((resolve) => {
			timer = setTimeout(resolve, REREAD_WAIT_MS, false);
		}),
	]);
	clearTimeout(timer);
	if (done) return books.get(locale)?.book ?? null;
	rereadMissedAt.set(locale, Date.now());
	return null;
}

async function bookFor(locale: Locale): Promise<Book> {
	const known = books.get(locale);
	if (known && Date.now() - known.at < BOOK_FRESH_MS) return known.book;
	const stored = await bookCaches
		.get(locale)
		?.load()
		.catch(() => null);
	const cached = z.record(z.string(), bookSchema).safeParse(stored?.parts);
	const readAt = stored?.age[0] ?? 0;
	const latest = books.get(locale);
	// This copy is as new as the cache's, or the cache didn't answer.
	if (latest && (!cached.success || latest.readAt >= readAt)) {
		if (latest.readAt > 0) latest.at = Date.now();
		return latest.book;
	}
	// A newer copy with days missing: those days changed, so the older copy of them may hold removed
	// or outdated translations. Neon has the current ones, and reading it writes them back.
	if (cached.success && !stored?.complete) {
		const book = await rereadBook(locale);
		if (book) return book;
	}
	const book: Book = cached.success
		? Object.assign({}, ...Object.values(cached.data))
		: {};
	// With days missing it is never fresh and counts as older than any copy, so the next visit looks
	// for a whole one. The days it has are the cache's current ones, whichever copy they came from.
	const whole = cached.success && stored?.complete === true;
	books.set(locale, {
		book,
		readAt: whole ? readAt : 0,
		at: whole ? Date.now() : 0,
	});
	return book;
}

type Source = "x" | "reddit" | "youtube";

/** Gives a post its translation in this language, or null when it has none. */
export async function translationsFor(
	locale: Locale,
): Promise<
	(source: Source, post: { id: string; language: string }) => Translation | null
> {
	const book = await bookFor(locale);
	return (source, { id, language }) => {
		const found = language === locale ? undefined : book[`${source}:${id}`];
		return found ? { locale, ...found } : null;
	};
}

/** The post with its translation, when the reader's language has one. */
export function withTranslation<Post extends { id: string; language: string }>(
	source: Source,
	post: Post,
	translate: Awaited<ReturnType<typeof translationsFor>>,
): Post & { translation?: Translation } {
	const translation = translate(source, post);
	return translation ? { ...post, translation } : post;
}

/** Whole translations of these posts straight from Neon, for posts older than the stored window. */
export async function readTranslations(
	postIds: readonly string[],
	locale: Locale,
): Promise<Map<string, string>> {
	if (postIds.length === 0 || !(await hasTable())) return new Map();
	const rows = await createDb()
		.select({
			postId: tradelyPost.postId,
			text: tradelyPostTranslation.text,
		})
		.from(tradelyPostTranslation)
		.innerJoin(
			tradelyPost,
			and(eq(tradelyPost.postId, tradelyPostTranslation.postId), isCurrent),
		)
		.where(
			and(
				inArray(tradelyPost.postId, [...postIds]),
				eq(tradelyPostTranslation.locale, locale),
				ne(tradelyPostTranslation.text, ""),
				ne(sql`coalesce(${tradelyPost.language}, '')`, locale),
				eq(tradelyPost.hidden, false),
			),
		);
	return new Map(rows.map((row) => [row.postId, row.text]));
}

/** A condition on `tradely_post`: it has a translation in this language. Null without the table. */
export async function translatedInto(locale: Locale) {
	if (!(await hasTable())) return null;
	return sql`exists (select 1 from ${tradelyPostTranslation} where ${and(
		eq(tradelyPostTranslation.postId, tradelyPost.postId),
		eq(tradelyPostTranslation.locale, locale),
		ne(tradelyPostTranslation.text, ""),
		isCurrent,
	)})`;
}

/** One X post's whole translation, for a card a reader opens. */
export async function postTranslationImpl(
	id: string,
	locale: Locale,
): Promise<string | null> {
	const key = `x:${id}`;
	return (await readTranslations([key], locale)).get(key) ?? null;
}

const translationIsOn = () =>
	(env.TRANSLATE_POSTS ?? (env.VERCEL_ENV === "production" ? "on" : "off")) ===
	"on";

/** Posts with no translation of their current words in this language, newest first. */
async function untranslated(locale: Locale) {
	const db = createDb();
	const rows = await db
		.select({
			postId: tradelyPost.postId,
			postedAt: tradelyPost.postedAt,
			language: tradelyPost.language,
			text: sourceText,
			hash: sourceHash,
		})
		.from(tradelyPost)
		.where(
			and(
				eq(tradelyPost.hidden, false),
				gte(tradelyPost.postedAt, windowStart()),
				ne(sql`coalesce(${tradelyPost.language}, 'other')`, locale),
				ne(sql`trim(${sourceText})`, ""),
				notExists(
					db
						.select({ one: sql`1` })
						.from(tradelyPostTranslation)
						.where(
							and(
								eq(tradelyPostTranslation.postId, tradelyPost.postId),
								eq(tradelyPostTranslation.locale, locale),
								isCurrent,
							),
						),
				),
			),
		)
		.orderBy(desc(tradelyPost.postedAt))
		.limit(MAX_PER_RUN);
	return rows.map((row) => ({ ...row, locale }));
}

/** Translates what is missing, newest first. True when it saved anything. */
async function translateMissing(): Promise<boolean> {
	const queue = (await Promise.all(TRANSLATION_LOCALES.map(untranslated)))
		.flat()
		.sort((a, b) => (b.postedAt?.getTime() ?? 0) - (a.postedAt?.getTime() ?? 0))
		.slice(0, MAX_PER_RUN);
	if (queue.length === 0) return false;
	const signal = AbortSignal.timeout(RUN_MS);
	const db = createDb();
	let saved = 0;
	let errors = 0;
	async function work() {
		while (errors < MAX_ERRORS && !signal.aborted) {
			const item = queue.shift();
			if (!item) return;
			try {
				const { text, model } = await translatePost(
					fullText(item.text),
					item.locale,
					signal,
					item.language ?? undefined,
				);
				const row = { text, model, sourceHash: item.hash };
				await db
					.insert(tradelyPostTranslation)
					.values({ postId: item.postId, locale: item.locale, ...row })
					.onConflictDoUpdate({
						target: [
							tradelyPostTranslation.postId,
							tradelyPostTranslation.locale,
						],
						set: { ...row, translatedAt: new Date() },
					});
				saved += 1;
			} catch (error) {
				if (signal.aborted) return;
				errors += 1;
				console.error(`${item.postId} not translated`, error);
			}
		}
	}
	await Promise.all(Array.from({ length: CONCURRENCY }, work));
	console.info(
		`Translated ${saved} posts, ${errors} failed, ${queue.length} left for the next run`,
	);
	return saved > 0;
}

let translating: Promise<void> | undefined;

/** Whether a run is under way, here or on another instance: posts saved since it began aren't in it. */
export async function isTranslating(): Promise<boolean> {
	return (
		translating !== undefined ||
		Boolean(await cache.get(RUNNING_KEY).catch(() => null))
	);
}

/** When a collector last saved a post, or null without a Neon store. */
export async function lastCollectedAt(): Promise<Date | null> {
	if (!neonConfigured()) return null;
	const [row] = await createDb()
		.select({ at: max(tradelyPost.ingestedAt) })
		.from(tradelyPost);
	return row?.at ?? null;
}

/** After a store read: shows the translations Neon has. It never makes one, so visits cost nothing. */
export async function refreshTranslations(): Promise<void> {
	try {
		if (await hasTable()) await Promise.all(TRANSLATION_LOCALES.map(loadBook));
	} catch (error) {
		console.error("Translations not refreshed", error);
	}
}

/**
 * Makes the missing translations, for a collector's call and the hourly job. One run at a time on
 * this instance, and none while another instance holds the mark, so no post is paid for twice. It
 * never throws.
 */
export function translateNewPosts(): Promise<void> {
	translating ??= (async () => {
		try {
			if (!translationIsOn() || !(await hasTable())) return;
			if (await cache.get(RUNNING_KEY).catch(() => null)) return;
			await cache
				.set(RUNNING_KEY, true, { ttl: RUN_MS / 1000 + 30 })
				.catch(() => undefined);
			try {
				if (await translateMissing())
					await Promise.all(TRANSLATION_LOCALES.map(loadBook));
			} finally {
				await cache.delete(RUNNING_KEY).catch(() => undefined);
			}
		} catch (error) {
			console.error("Post translations not updated", error);
		} finally {
			translating = undefined;
		}
	})();
	return translating;
}
