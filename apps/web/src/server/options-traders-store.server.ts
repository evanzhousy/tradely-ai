import {
	getRequest,
	setResponseHeader,
	setResponseStatus,
} from "@tanstack/react-start/server";
import { env } from "@tradely/env/server";
import { getCache, waitUntil } from "@vercel/functions";
import { fetchTweet, type Tweet } from "react-tweet/api";
import { z } from "zod";

import { previewText, toFeedPost } from "@/features/options-traders/feed-model";
import {
	type HomeData,
	type HomePage,
	type HomePerson,
	type HomePick,
	type HomePost,
	type HomeScope,
	type HomeSelection,
	personKey,
	selectHome,
	toHomeData,
	toHomePage,
} from "@/features/options-traders/home-model";
import {
	embeddedPosts,
	type LiveSnapshot,
	MAX_EMBEDS,
	type PageData,
	type SavedPost,
	type SnapshotFreshness,
} from "@/features/options-traders/model";
import type {
	RedditPost,
	RedditSnapshot,
} from "@/features/options-traders/reddit-model";
import {
	listedCount,
	listedPosts,
	type TraderPostsResponse,
} from "@/features/options-traders/trader-list-model";
import type {
	YouTubePost,
	YouTubeSnapshot,
} from "@/features/options-traders/youtube-model";
import { resolveLocale } from "@/i18n/locale";
import type { Locale } from "@/i18n/messages";
import {
	changedPartsCache,
	dayPart,
	inKeyOrder,
	type Parts,
} from "./changed-parts-cache.server";
import { SourceUnavailable } from "./notion.server";
import {
	buildLiveSnapshot,
	createXReader,
	tradersFor,
} from "./options-traders.server";
import {
	isTranslating,
	lastCollectedAt,
	refreshTranslations,
	translateNewPosts,
	translationsFor,
	withTranslation,
} from "./post-translations.server";
import { createRedditReader, redditSnapshot } from "./reddit-options.server";
import {
	type AuthorRow,
	neonStore,
	notionStore,
	type PostsStore,
	profileUrl,
} from "./tradely-posts.server";
import { createYouTubeReader, youtubeSnapshot } from "./youtube-options.server";

/**
 * The one store the options-traders pages read: Tradely Posts, read from Neon (or, as a fallback,
 * the Notion database it started in), kept as
 * the last good snapshot in this instance's memory and in Vercel's Runtime Cache, which outlives
 * cold starts and deploys. Nothing is committed to the repository and no job copies it.
 *
 * A snapshot under 15 minutes old is served as it is. Older, however old, it is still served at once
 * and a read runs after the response, so a visitor never waits while there is any good data. Only
 * with none at all (a cold instance and an empty Runtime Cache) does a request wait, up to 25
 * seconds, for the read, which goes on for the next visitor if it takes longer. A read either passes
 * every check or changes only the status, so a page shows the last good data with an honest note,
 * or, before any read has passed, an honest "unavailable".
 */

/**
 * Where Tradely Posts are read: `TRADELY_POSTS_STORE` when set, otherwise Neon wherever there is a
 * database, otherwise Notion wherever there is its token. Null when neither is configured.
 */
function postsStore(): PostsStore | null {
	const choice =
		env.TRADELY_POSTS_STORE ??
		(env.DATABASE_URL ? "neon" : env.NOTION_API_TOKEN ? "notion" : null);
	if (choice === "neon" && env.DATABASE_URL) return neonStore();
	if (choice === "notion" && env.NOTION_API_TOKEN)
		return notionStore(env.NOTION_API_TOKEN);
	return null;
}

const FRESH_MS = 15 * 60_000;
/** A cold read takes 10–15 s; past this, that one visitor gets the empty state. */
const WAIT_MS = 25_000;
const READ_TIMEOUT_MS = 60_000;
/** After a failed read, unless Notion asks for longer. */
const RETRY_MS = 60_000;

/** The record's shape is in the key, so a deploy that changes it starts from the store, not a stale shape. */
const CACHE_KEY = "options-traders/snapshot/v8";
/** Set while one instance reads, so another doesn't start a second read against Notion's rate. */
const READING_KEY = "options-traders/reading/v1";
const READING_TTL_SECONDS = 90;
/**
 * Avatar links X answered 404 for, every way the avatar route asked, with the first and the latest
 * such answer. X's image host sometimes answers 404 for a picture it has, so a link counts as missing
 * only after two 404s at least 5 minutes apart; a read then leaves it off the page, so a browser
 * doesn't request it. A picture the route gets from X clears its link's 404s, so the next read shows it
 * again. A link is forgotten 7 days after its latest 404, so a picture left off while it flapped is back
 * within a week, and a dead link is left off again after two more 404s. A new link is tried at once.
 */
const AVATAR_MISSES_KEY = "options-traders/avatar-misses/v1";
const AVATAR_MISS_KEEP_MS = 7 * 86_400_000;
const AVATAR_MISS_CONFIRM_MS = 5 * 60_000;
const avatarMissesSchema = z.record(
	z.string(),
	z.object({ first: z.iso.datetime(), last: z.iso.datetime() }),
);
type AvatarMisses = z.infer<typeof avatarMissesSchema>;

/**
 * A read with far fewer X posts than the last good one is more likely a collector fault than a real
 * week, so it keeps the last good data. Hiding rows still works: no removal drops a window below this.
 */
const MIN_X_POSTS = 50;

const EMBED_TIMEOUT_MS = 4000;
/** An embed is confirmed with X once a day, so a deleted post leaves within a day. */
const EMBED_CHECK_MS = 86_400_000;
const MAX_EMBED_LOOKUPS = 24;

export type StoreData = {
	/** When the read behind this data passed. */
	readAt: string;
	x: LiveSnapshot;
	reddit: RedditSnapshot;
	youtube: YouTubeSnapshot;
	/**
	 * Avatar links for Tradely's avatar routes, by lower-case X handle or `youtube:<channel>`; never
	 * sent to a page.
	 */
	avatars: Record<string, string>;
	/** When each embed was last confirmed with X. */
	embedsCheckedAt: Record<string, string>;
	/**
	 * Every visible post in the window by a trader the trader page lists, most viewed first, its text
	 * cut to a card's preview. Kept beside `x` so the X page and its JSON don't carry it.
	 */
	traderPosts: SavedPost[];
	/** The latest week of all three sources, for the home page. */
	home: HomeData;
};

type Attempt = {
	at: string;
	status: "partial" | "failed";
	reason: string;
	retryAt: string;
};

type StoreRecord = {
	version: 1;
	data: StoreData | null;
	attempt: Attempt | null;
};

const recordSchema = z.object({
	version: z.literal(1),
	data: z
		.looseObject({
			readAt: z.iso.datetime({ offset: true }),
			x: z.looseObject({
				posts: z.array(z.unknown()),
				postsThrough: z.string().nullable(),
			}),
			reddit: z.looseObject({
				posts: z.array(z.unknown()),
				postsThrough: z.string().nullable(),
			}),
			youtube: z.looseObject({
				posts: z.array(z.unknown()),
				postsThrough: z.string().nullable(),
			}),
			avatars: z.record(z.string(), z.string()),
			embedsCheckedAt: z.record(z.string(), z.string()),
			traderPosts: z.array(z.unknown()),
		})
		.nullable(),
	attempt: z
		.object({
			at: z.string(),
			status: z.enum(["partial", "failed"]),
			reason: z.string(),
			retryAt: z.string(),
		})
		.nullable(),
});

const homeSchema = z.looseObject({
	readAt: z.iso.datetime({ offset: true }),
	from: z.string(),
	to: z.string(),
	people: z.array(z.unknown()),
	posts: z.array(z.unknown()),
});

const cache = getCache({ namespace: "tradely" });

let memory: StoreRecord = { version: 1, data: null, attempt: null };
let reading: Promise<void> | undefined;

const time = (value: string | null | undefined) =>
	value ? Date.parse(value) : Number.NEGATIVE_INFINITY;

/** The newer of two records: data read later wins, then the later attempt. */
function newer(a: StoreRecord, b: StoreRecord): StoreRecord {
	const readA = time(a.data?.readAt);
	const readB = time(b.data?.readAt);
	if (readA !== readB) return readA > readB ? a : b;
	return time(a.attempt?.at) >= time(b.attempt?.at) ? a : b;
}

const recordCache = changedPartsCache(CACHE_KEY);

/** The lists of posts, which are kept by day; everything else in the data is small or rarely changes. */
const LISTS = ["x", "traderPosts", "reddit", "youtube", "home"] as const;
type ListName = (typeof LISTS)[number];
type ListItem = { key: string; postedAt: string; item: unknown };

function listsOf(data: StoreData): Record<ListName, ListItem[]> {
	const byId = (post: { id: string; postedAt: string }) => ({
		key: post.id,
		postedAt: post.postedAt,
		item: post,
	});
	return {
		x: data.x.posts.map(byId),
		traderPosts: data.traderPosts.map(byId),
		reddit: data.reddit.posts.map(byId),
		youtube: data.youtube.posts.map(byId),
		home: data.home.posts.map((item) => ({
			key: `${item.source}:${item.post.id}`,
			postedAt: item.post.postedAt,
			item,
		})),
	};
}

type DayPart = Partial<Record<ListName, Record<string, unknown>>>;

/** The record as the cache keeps it: each day's posts, the order of each list, and the rest. */
function toParts({ data, attempt }: StoreRecord): {
	head: unknown;
	parts: Parts;
} {
	if (!data) return { head: { version: 1, data: null, attempt }, parts: {} };
	const lists = listsOf(data);
	const days: Record<string, DayPart> = {};
	for (const name of LISTS) {
		// By key, so a post whose views moved it up the list changes the order and not its day.
		const sorted = [...lists[name]].sort((a, b) => (a.key < b.key ? -1 : 1));
		for (const { key, postedAt, item } of sorted) {
			const day = dayPart(postedAt);
			days[day] ??= {};
			days[day][name] ??= {};
			days[day][name][key] = item;
		}
	}
	const { posts: _x, profiles, embeds, ...x } = data.x;
	const { posts: _reddit, ...reddit } = data.reddit;
	const { posts: _youtube, ...youtube } = data.youtube;
	const { posts: _home, people, ...home } = data.home;
	return {
		head: {
			version: 1,
			attempt,
			data: {
				readAt: data.readAt,
				x,
				reddit,
				youtube,
				home,
				embedsCheckedAt: data.embedsCheckedAt,
			},
		},
		parts: {
			...days,
			order: Object.fromEntries(
				LISTS.map((name) => [name, lists[name].map(({ key }) => key)]),
			),
			profiles: profiles ?? [],
			people,
			avatars: inKeyOrder(data.avatars),
			embeds: inKeyOrder(embeds ?? {}),
		},
	};
}

const headSchema = z.object({
	version: z.literal(1),
	attempt: z.unknown(),
	data: z
		.object({
			readAt: z.string(),
			x: z.looseObject({}),
			reddit: z.looseObject({}),
			youtube: z.looseObject({}),
			home: z.looseObject({}),
			embedsCheckedAt: z.unknown(),
		})
		.nullable(),
});
const orderSchema = z.record(z.enum(LISTS), z.array(z.string()));

/** The record {@link toParts} took apart. Throws when anything in it is missing. */
function fromParts(storedHead: unknown, parts: Parts): StoreRecord {
	const { data, ...head } = headSchema.parse(storedHead);
	if (!data) return recordSchema.parse({ ...head, data: null }) as StoreRecord;
	const order = orderSchema.parse(parts.order);
	const found = new Map<string, unknown>();
	for (const [name, part] of Object.entries(parts)) {
		if (!name.startsWith("day/")) continue;
		for (const [list, items] of Object.entries(part as DayPart)) {
			for (const [key, item] of Object.entries(items ?? {})) {
				found.set(`${list} ${key}`, item);
			}
		}
	}
	const posts = (list: ListName) =>
		order[list].map((key) => {
			const item = found.get(`${list} ${key}`);
			if (!item) throw new Error(`${list} ${key} is not in the cached posts`);
			return item;
		});
	return recordSchema.parse({
		...head,
		data: {
			...data,
			x: {
				...data.x,
				posts: posts("x"),
				profiles: parts.profiles,
				embeds: parts.embeds,
			},
			reddit: { ...data.reddit, posts: posts("reddit") },
			youtube: { ...data.youtube, posts: posts("youtube") },
			avatars: parts.avatars,
			traderPosts: posts("traderPosts"),
			home: homeSchema.parse({
				...data.home,
				people: parts.people,
				posts: posts("home"),
			}),
		},
	}) as StoreRecord;
}

async function fromCache(): Promise<StoreRecord | null> {
	try {
		const stored = await recordCache.load();
		return stored?.complete ? fromParts(stored.head, stored.parts) : null;
	} catch {
		return null;
	}
}

async function toCache(record: StoreRecord) {
	const { head, parts } = toParts(record);
	const ms = (value: string | undefined) => (value ? Date.parse(value) : 0);
	await recordCache.save(
		[ms(record.data?.readAt), ms(record.attempt?.at)],
		head,
		parts,
	);
}

/** A deploy or another instance may hold a newer record; this instance's own copy is checked first. */
async function current(): Promise<StoreRecord> {
	if (Date.now() - time(memory.data?.readAt) >= FRESH_MS) {
		const cached = await fromCache();
		if (cached) memory = newer(cached, memory);
	}
	return memory;
}

/** Keeps a read going after the response, on Vercel; a long-running local server needs nothing. */
function afterResponse(promise: Promise<unknown>) {
	let request:
		| (Request & { waitUntil?: (p: Promise<unknown>) => void })
		| undefined;
	try {
		request = getRequest();
	} catch {
		request = undefined;
	}
	if (request?.waitUntil) request.waitUntil(promise);
	else waitUntil(promise);
}

/**
 * X's own data for a post, or `gone` when X's embed endpoint confirms it was deleted or its account
 * is private or suspended. Anything else is unknown, and an unknown post stays with Tradely's card.
 */
async function lookUp(post: SavedPost): Promise<Tweet | "gone" | null> {
	try {
		const result = await fetchTweet(post.id, {
			signal: AbortSignal.timeout(EMBED_TIMEOUT_MS),
		});
		if (result.data?.id_str === post.id) return result.data;
		if (!result.notFound && !result.tombstone) return null;
		const oembed = new URL("https://publish.x.com/oembed");
		oembed.searchParams.set("omit_script", "1");
		oembed.searchParams.set("url", post.url);
		const response = await fetch(oembed, {
			redirect: "error",
			signal: AbortSignal.timeout(EMBED_TIMEOUT_MS),
		});
		return response.status === 404 || response.status === 403 ? "gone" : null;
	} catch {
		return null;
	}
}

/**
 * The embeds for the {@link MAX_EMBEDS} most-viewed posts, and the posts X confirms are gone, which
 * leave the page and hand their slot to the next post. An embed is reused for a day before X is
 * asked again; a failed lookup keeps the last one.
 */
async function checkEmbeds(
	posts: readonly SavedPost[],
	previous: StoreData | null,
	checkedNow: string,
) {
	const embeds: Record<string, Tweet> = {};
	const checkedAt: Record<string, string> = {};
	const gone = new Set<string>();
	const order = embeddedPosts(posts);
	// `embeddedPosts` stops at the cap; the posts after it fill a slot a gone post frees.
	const queue = [
		...order,
		...posts
			.filter((post) => post.views !== null && !order.includes(post))
			.sort(
				(a, b) => (b.views ?? 0) - (a.views ?? 0) || a.id.localeCompare(b.id),
			),
	];
	let index = 0;
	let slots = 0;
	let lookups = 0;
	while (slots < MAX_EMBEDS && index < queue.length) {
		const batch = queue.slice(index, index + MAX_EMBEDS - slots);
		index += batch.length;
		const results = await Promise.all(
			batch.map(async (post) => {
				const known = previous?.x.embeds?.[post.id];
				const checked = previous?.embedsCheckedAt[post.id];
				if (
					(known &&
						checked &&
						Date.parse(checkedNow) - Date.parse(checked) < EMBED_CHECK_MS) ||
					lookups >= MAX_EMBED_LOOKUPS
				) {
					return { post, tweet: known, checked };
				}
				lookups += 1;
				const found = await lookUp(post);
				if (found === "gone") return { post, gone: true as const };
				return found
					? { post, tweet: found, checked: checkedNow }
					: { post, tweet: known, checked };
			}),
		);
		for (const result of results) {
			if ("gone" in result) {
				gone.add(result.post.id);
				continue;
			}
			slots += 1;
			if (result.tweet) {
				embeds[result.post.id] = result.tweet;
				checkedAt[result.post.id] = result.checked ?? checkedNow;
			}
		}
	}
	return { embeds, checkedAt, gone };
}

async function avatarMisses(): Promise<AvatarMisses> {
	const parsed = avatarMissesSchema.safeParse(
		await cache.get(AVATAR_MISSES_KEY).catch(() => null),
	);
	if (!parsed.success) return {};
	const since = Date.now() - AVATAR_MISS_KEEP_MS;
	return Object.fromEntries(
		Object.entries(parsed.data).filter(
			([, miss]) => Date.parse(miss.last) > since,
		),
	);
}

const isMissing = (miss: AvatarMisses[string] | undefined) =>
	miss !== undefined &&
	Date.parse(miss.last) - Date.parse(miss.first) >= AVATAR_MISS_CONFIRM_MS;

/** One write at a time on this instance, since a page's pictures are requested together. */
let avatarMissWrites: Promise<void> = Promise.resolve();

/** Called by the avatar route when X has no picture at a link; a second 404 later confirms it. */
export function rememberMissingAvatar(source: string): Promise<void> {
	avatarMissWrites = avatarMissWrites
		.then(async () => {
			const misses = await avatarMisses();
			const now = new Date().toISOString();
			misses[source] = { first: misses[source]?.first ?? now, last: now };
			await cache.set(AVATAR_MISSES_KEY, misses, {
				ttl: AVATAR_MISS_KEEP_MS / 1000,
			});
		})
		.catch(() => undefined);
	return avatarMissWrites;
}

/**
 * Called by the avatar route when X served the picture at a link: its 404s are cleared, so a picture X
 * answers 404 for now and then isn't left off. Runs after the response, in the same queue as the 404s.
 */
export function forgetMissingAvatar(source: string): void {
	avatarMissWrites = avatarMissWrites
		.then(async () => {
			const misses = await avatarMisses();
			if (!(source in misses)) return;
			delete misses[source];
			await cache.set(AVATAR_MISSES_KEY, misses, {
				ttl: AVATAR_MISS_KEEP_MS / 1000,
			});
		})
		.catch(() => undefined);
	afterResponse(avatarMissWrites);
}

/** The path a page uses for an X trader's picture, answered by the avatar route. */
const xAvatarPath = (handle: string) =>
	`/api/options-traders/avatar/x/${handle}`;

/** The path a page uses for a YouTube channel's picture, and its link's key in {@link StoreData.avatars}. */
const youtubeAvatarPath = (handle: string) =>
	`/api/options-traders/avatar/youtube/${encodeURIComponent(handle.toLowerCase())}`;
export const youtubeAvatarKey = (handle: string) =>
	`youtube:${handle.toLowerCase()}`;

const HOME_SOURCE_OF = {
	"x.com": "x",
	"reddit.com": "reddit",
	"youtube.com": "youtube",
} as const;

/**
 * The home page's week, from the posts and authors of this read. A person is named and pictured as in
 * their newest post that says. When YouTube's read failed, its last good week stays in.
 */
function homeOf(
	readAt: string,
	authors: readonly AuthorRow[],
	posts: {
		x: readonly SavedPost[];
		reddit: readonly RedditPost[];
		youtube: readonly YouTubePost[] | null;
	},
	xAvatars: ReadonlyMap<string, string | null>,
	previous: HomeData | undefined,
): HomeData {
	const rows = new Map(
		authors.map((row) => [
			`${HOME_SOURCE_OF[row.platform]}:${row.postId}`,
			row,
		]),
	);
	const items: HomePost[] = [
		...posts.x.map((post) => ({
			source: "x" as const,
			post: toFeedPost(post),
		})),
		...posts.reddit.map((post) => ({ source: "reddit" as const, post })),
		...(posts.youtube ?? []).map((post) => ({
			source: "youtube" as const,
			post,
		})),
	].flatMap((item) => {
		const row = rows.get(`${item.source}:${item.post.id}`);
		return row
			? [
					{
						...item,
						person: personKey(item.source, row.handle),
						bias: row.bias,
					},
				]
			: [];
	});
	const people = new Map<string, HomePerson>();
	const newestFirst = [...authors].sort(
		(a, b) => Date.parse(b.postedAt) - Date.parse(a.postedAt),
	);
	for (const row of newestFirst) {
		const source = HOME_SOURCE_OF[row.platform];
		const key = personKey(source, row.handle);
		const known = people.get(key);
		if (known) {
			if (source === "youtube" && row.avatarSource) {
				known.avatar ??= youtubeAvatarPath(row.handle);
			}
			continue;
		}
		people.set(key, {
			key,
			source,
			handle: row.handle,
			name: row.name.trim() || row.handle,
			avatar:
				source === "x"
					? (xAvatars.get(row.handle.toLowerCase()) ?? null)
					: source === "youtube" && row.avatarSource
						? youtubeAvatarPath(row.handle)
						: null,
			url: profileUrl(row.platform, row.handle),
		});
	}
	if (!posts.youtube && previous) {
		items.push(...previous.posts.filter((item) => item.source === "youtube"));
		for (const person of previous.people) {
			if (person.source === "youtube") people.set(person.key, person);
		}
	}
	return toHomeData(readAt, [...people.values()], items);
}

async function readPosts(
	store: PostsStore,
	previous: StoreData | null,
	attemptedAt: string,
): Promise<StoreData> {
	const signal = AbortSignal.timeout(READ_TIMEOUT_MS);
	const started = Date.now();
	const x = await createXReader(store)(signal);
	const xMs = Date.now() - started;
	const snapshot = buildLiveSnapshot(x, attemptedAt);
	if (
		snapshot.posts.length < MIN_X_POSTS &&
		(previous?.x.posts.length ?? 0) >= MIN_X_POSTS
	) {
		throw new SourceUnavailable("partial", "too_few_rows");
	}
	// Notion is read one request at a time, so the two reads together stay under its rate; the X
	// lookups go to X, so they run while Notion answers the Reddit read.
	const [reddit, { embeds, checkedAt, gone }] = await Promise.all([
		createRedditReader(store)(signal),
		checkEmbeds(snapshot.posts, previous, attemptedAt),
	]);
	if (reddit.posts.length === 0 && (previous?.reddit.posts.length ?? 0) > 0) {
		throw new SourceUnavailable("partial", "too_few_rows");
	}
	// After the Reddit read, not beside it, so Notion still gets one request at a time. YouTube is the
	// newest source, so a failed or empty read keeps its last good videos and never holds up X or Reddit.
	const youtube = await createYouTubeReader(store)(signal).catch((error) => {
		console.error("Options traders kept its last YouTube videos", error);
		return null;
	});
	const freshVideos =
		youtube && (youtube.posts.length > 0 || !previous) ? youtube : null;
	const videos: YouTubeSnapshot = freshVideos
		? youtubeSnapshot(freshVideos, attemptedAt)
		: (previous?.youtube ??
			youtubeSnapshot(
				{ posts: [], authors: [], through: null, sourceUpdatedAt: null },
				attemptedAt,
			));
	const authors = [
		...x.authors,
		...reddit.authors,
		...(youtube?.authors ?? []),
	].filter((row) => !gone.has(row.postId));
	// The link stays in the store for the avatar route; a page only gets Tradely's own path.
	const avatars: Record<string, string> = {};
	for (const row of authors) {
		if (row.platform === "youtube.com" && row.avatarSource) {
			avatars[youtubeAvatarKey(row.handle)] ??= row.avatarSource;
		}
	}
	if (!freshVideos) {
		for (const [key, link] of Object.entries(previous?.avatars ?? {})) {
			if (key.startsWith("youtube:")) avatars[key] ??= link;
		}
	}
	const misses = await avatarMisses();
	const profiles = tradersFor(authors, (profile) => {
		if (profile.platform !== "x.com" || !profile.avatarSource) return null;
		avatars[profile.handle.toLowerCase()] = profile.avatarSource;
		return isMissing(misses[profile.avatarSource])
			? null
			: xAvatarPath(profile.handle);
	});
	// The trader page's posts come from this read too, so a post count and the posts behind it agree:
	// the listed traders' Options Flow posts, those X hasn't said are gone.
	const traderPosts = listedPosts(x.posts.filter((post) => !gone.has(post.id)))
		.map((post) => ({ ...post, text: previewText(post.text) }))
		.sort(
			(a, b) => (b.views ?? -1) - (a.views ?? -1) || a.id.localeCompare(b.id),
		);
	console.info(
		`Options traders read X posts in ${xMs} ms, then Reddit posts, YouTube videos and X embeds in ${Date.now() - started - xMs} ms (${videos.posts.length} videos); ${listedCount(traderPosts)} traders listed with ${traderPosts.length} options posts`,
	);
	if (gone.size > 0) {
		console.warn(
			`Options traders left out ${gone.size} posts X says are gone: ${[...gone].join(", ")}`,
		);
	}
	return {
		readAt: attemptedAt,
		x: {
			...snapshot,
			posts: snapshot.posts.filter((post) => !gone.has(post.id)),
			profiles,
			embeds,
		},
		reddit: redditSnapshot(reddit, attemptedAt),
		youtube: videos,
		avatars,
		embedsCheckedAt: checkedAt,
		traderPosts,
		home: homeOf(
			attemptedAt,
			authors,
			{
				x: x.posts.filter((post) => !gone.has(post.id)),
				reddit: reddit.posts,
				youtube: freshVideos?.posts ?? null,
			},
			new Map(
				profiles.flatMap((profile) =>
					profile.platform === "x.com"
						? [[profile.handle.toLowerCase(), profile.avatar]]
						: [],
				),
			),
			previous?.home,
		),
	};
}

async function read(store: PostsStore) {
	const attemptedAt = new Date().toISOString();
	const previous = memory.data;
	try {
		const data = await readPosts(store, previous, attemptedAt);
		memory = newer({ version: 1, data, attempt: null }, memory);
	} catch (error) {
		const unavailable = error instanceof SourceUnavailable ? error : undefined;
		const invalid = error instanceof z.ZodError;
		const reason =
			unavailable?.code ??
			(invalid
				? "invalid_source"
				: error instanceof DOMException && error.name === "TimeoutError"
					? "read_timed_out"
					: "read_failed");
		console.error(`Options traders kept its last good data: ${reason}`);
		memory = {
			version: 1,
			data: memory.data,
			attempt: {
				at: attemptedAt,
				status: unavailable?.health ?? (invalid ? "partial" : "failed"),
				reason,
				retryAt: new Date(
					Date.now() + Math.max(RETRY_MS, unavailable?.retryAfterMs ?? 0),
				).toISOString(),
			},
		};
	}
	await toCache(memory);
}

/**
 * One read at a time on this instance, and none while another instance holds the reading mark. An
 * instance removes only a mark it set itself, so one that found another's mark leaves it in place.
 */
function startRead(store: PostsStore, force: boolean): Promise<void> {
	if (reading) return reading;
	reading = (async () => {
		const mark = crypto.randomUUID();
		let marked = false;
		try {
			if (!force && (await cache.get(READING_KEY).catch(() => null))) return;
			await cache
				.set(READING_KEY, mark, { ttl: READING_TTL_SECONDS })
				.catch(() => undefined);
			marked = true;
			await read(store);
		} finally {
			if (marked && (await cache.get(READING_KEY).catch(() => null)) === mark) {
				await cache.delete(READING_KEY).catch(() => undefined);
			}
			reading = undefined;
		}
	})();
	return reading;
}

export type StoreState =
	/** No store configured here, so nothing can be read: local work without a database. */
	| { kind: "unconfigured" }
	/** No read has passed yet, or the last good data expired. */
	| { kind: "unavailable"; attempt: Attempt | null }
	| { kind: "ready"; data: StoreData; attempt: Attempt | null };

/**
 * The day Tradely Posts last changed, for the sitemap: when the collector last wrote a row in the
 * stored read. Never starts a read.
 */
/**
 * What the sitemap and llms.txt take from the stored read, without starting one: the day Tradely
 * Posts last changed, and whether the trader page lists anyone. Both are null with nothing stored.
 */
export async function directoryIndexState(): Promise<{
	updated: string | null;
	listsTraders: boolean | null;
}> {
	const state = await loadStore({ wait: false });
	if (state.kind !== "ready") return { updated: null, listsTraders: null };
	const { freshness, digestWindow } = state.data.x;
	return {
		updated: (freshness.sourceUpdatedAt ?? digestWindow.to).slice(0, 10),
		listsTraders: state.data.traderPosts.length > 0,
	};
}

/**
 * The store as a page should show it. `wait` lets a page request start a read when the data is older
 * than 15 minutes, and wait for it only when there is no data at all; the avatar route never waits,
 * so an image can't start a read.
 */
export async function loadStore({
	wait,
}: {
	wait: boolean;
}): Promise<StoreState> {
	const store = postsStore();
	let record = await current();
	if (!store) {
		return record.data
			? { kind: "ready", data: record.data, attempt: record.attempt }
			: { kind: "unconfigured" };
	}
	const age = Date.now() - time(record.data?.readAt);
	const retryLater = Date.now() < time(record.attempt?.retryAt);
	if (wait && age >= FRESH_MS && !retryLater) {
		const blocking = !record.data;
		const pending = startRead(store, blocking);
		afterResponse(pending.then(refreshTranslations));
		if (blocking) {
			await Promise.race([
				pending,
				new Promise((resolve) => setTimeout(resolve, WAIT_MS)),
			]);
			record = memory;
		}
	}
	return record.data
		? { kind: "ready", data: record.data, attempt: record.attempt }
		: { kind: "unavailable", attempt: record.attempt };
}

const jobAnswer = (status: string, code: number, retryAfter?: number) =>
	Response.json(
		{ status },
		{
			status: code,
			headers: {
				"Cache-Control": "no-store",
				...(retryAfter ? { "Retry-After": String(retryAfter) } : {}),
			},
		},
	);

/**
 * The hourly job (`apps/web/vercel.json`): translates what the collectors' calls missed and works
 * through older posts. No secret, as for {@link collectedResponse}: a post with a translation of its
 * current words is never translated again, so more calls don't cost more.
 */
export async function translateResponse(): Promise<Response> {
	if (await isTranslating()) return jobAnswer("busy", 200);
	afterResponse(translateNewPosts());
	return jobAnswer("started", 202);
}

/**
 * The answer to a collector that has just saved posts: they are translated, then the store is read,
 * so a post is usually in both languages when a page first shows it. The call carries no secret,
 * because it can't be made to repeat work: it starts only when Neon holds posts newer than
 * the last good read, and one run at a time. A 503 asks the collector to try again; if it never does,
 * the hourly job translates the posts and the next visit that finds old data reads them.
 */
export async function collectedResponse(): Promise<Response> {
	const store = postsStore();
	if (!store) return jobAnswer("unconfigured", 404);
	const record = await current();
	if (Date.now() < time(record.attempt?.retryAt))
		return jobAnswer("unavailable", 503, 60);
	let collected: Date | null;
	try {
		collected = await lastCollectedAt();
	} catch (error) {
		console.error("The last collected post could not be read", error);
		return jobAnswer("unavailable", 503, 60);
	}
	if (!collected || collected.getTime() <= time(record.data?.readAt))
		return jobAnswer("up_to_date", 200);
	if (
		reading ||
		(await cache.get(READING_KEY).catch(() => null)) ||
		(await isTranslating())
	) {
		return jobAnswer("busy", 503, 60);
	}
	// Translating never throws and stops after 90 seconds, so the read always follows.
	afterResponse(translateNewPosts().then(() => startRead(store, false)));
	return jobAnswer("started", 202);
}

/** A snapshot's freshness with the store's last attempt, when that attempt failed after the data. */
export function withAttempt(
	freshness: SnapshotFreshness,
	attempt: Attempt | null,
): SnapshotFreshness {
	if (!attempt || time(attempt.at) <= time(freshness.dataSyncedAt)) {
		return freshness;
	}
	return {
		...freshness,
		status: attempt.status,
		lastAttemptedAt: attempt.at,
		reason: attempt.reason,
	};
}

const FRESH_CACHE =
	"public, max-age=0, s-maxage=900, stale-while-revalidate=21600";
/** Failures are cached briefly too, so visitors cannot multiply retries against Notion. */
const DELAYED_CACHE = "public, max-age=0, s-maxage=300";
const UNAVAILABLE_CACHE = "public, max-age=0, s-maxage=60";

/** The JSON view of one page's data, for anything that links the feed rather than the page. */
export async function feedResponse(
	page: "x" | "reddit" | "youtube",
): Promise<Response> {
	const state = await loadStore({ wait: true });
	if (state.kind === "unconfigured") {
		return new Response(null, {
			status: 204,
			headers: { "Cache-Control": DELAYED_CACHE },
		});
	}
	if (state.kind === "unavailable") {
		return Response.json(
			{ status: "unavailable", reason: state.attempt?.reason ?? null },
			{
				status: 503,
				headers: { "Retry-After": "60", "Cache-Control": UNAVAILABLE_CACHE },
			},
		);
	}
	const snapshot =
		page === "x"
			? state.data.x
			: page === "reddit"
				? state.data.reddit
				: state.data.youtube;
	const freshness = withAttempt(snapshot.freshness, state.attempt);
	return Response.json(
		{ ...snapshot, freshness },
		{
			headers: {
				"Cache-Control":
					freshness.status === "success" ? FRESH_CACHE : DELAYED_CACHE,
			},
		},
	);
}

const TRADER_HANDLE = /^[a-zA-Z0-9_]{1,15}$/;

/**
 * One listed trader's Options Flow posts, most viewed first, for the trader page when a reader opens
 * them: the feed API's `?trader=<handle>&lang=<reader's>`. It reads the store as the pages do, so data that is stale
 * starts a read after the answer, and an instance with nothing to answer from reads first, waiting
 * as long as a page would (then 503, as the page would be).
 */
export async function traderPostsResponse(
	handle: string,
	locale: Locale,
): Promise<Response> {
	if (!TRADER_HANDLE.test(handle)) {
		return Response.json({ status: "invalid_handle" }, { status: 400 });
	}
	// An instance with nothing in memory or the shared cache reads the posts (once, across instances)
	// rather than answering 503 straight away to a reader opening a trader.
	const state = await loadStore({ wait: true });
	if (state.kind !== "ready") {
		return Response.json(
			{ status: "unavailable" },
			{
				status: 503,
				headers: { "Retry-After": "60", "Cache-Control": UNAVAILABLE_CACHE },
			},
		);
	}
	const key = handle.toLowerCase();
	const posts = state.data.traderPosts.filter(
		(post) => post.handle.toLowerCase() === key,
	);
	const freshness = withAttempt(state.data.x.freshness, state.attempt);
	const cacheControl =
		freshness.status === "success" ? FRESH_CACHE : DELAYED_CACHE;
	if (posts.length === 0) {
		return Response.json(
			{ status: "not_listed" },
			{ status: 404, headers: { "Cache-Control": cacheControl } },
		);
	}
	const translate = await translationsFor(locale);
	const body: TraderPostsResponse = {
		handle: posts[0]?.handle ?? handle,
		posts: posts.map((post) =>
			withTranslation("x", toFeedPost(post), translate),
		),
	};
	return Response.json(body, { headers: { "Cache-Control": cacheControl } });
}

/** The first request for a page, not a server function call from a page already in the browser. */
function isDocumentRequest() {
	try {
		return !new URL(getRequest().url).pathname.startsWith(
			process.env.TSS_SERVER_FN_BASE ?? "/_serverFn",
		);
	} catch {
		return false;
	}
}

/** An empty page is not a page to index, or to keep: a search engine and a CDN both come back. */
export function answerUnavailable() {
	if (!isDocumentRequest()) return;
	setResponseStatus(503);
	setResponseHeader("Retry-After", "60");
}

async function pageData<Snapshot extends { freshness: SnapshotFreshness }>(
	pick: (data: StoreData) => Snapshot,
): Promise<PageData<Snapshot>> {
	const state = await loadStore({ wait: true });
	if (state.kind === "ready") {
		const snapshot = pick(state.data);
		return {
			state: "ready",
			snapshot: {
				...snapshot,
				freshness: withAttempt(snapshot.freshness, state.attempt),
			},
		};
	}
	answerUnavailable();
	return {
		state: state.kind,
		snapshot: null,
		reason:
			state.kind === "unavailable" ? (state.attempt?.reason ?? null) : null,
	};
}

/** The X page's loader reduces this to what it shows, and builds the structured data's list itself. */
/** The X page's loader, with how many traders the trader page lists for its link there. */
export async function loadTradersPage(): Promise<
	PageData<LiveSnapshot & { listedTraders: number }>
> {
	return pageData((data) => ({
		...data.x,
		listedTraders: listedCount(data.traderPosts),
	}));
}

/** The summaries are Chinese, so only a reader in Chinese is sent them. */
const withoutSummaries = <Item extends HomePost>(items: Item[]): Item[] =>
	resolveLocale() === "zh"
		? items
		: items.map((item) =>
				item.source === "x"
					? item
					: { ...item, post: { ...item.post, summary: undefined } },
			);

/** The home page's week, each post with its translation, so its cards and its choice of posts agree. */
async function homeFor(locale: Locale): Promise<(home: HomeData) => HomeData> {
	const translate = await translationsFor(locale);
	return (home) => ({
		...home,
		posts: home.posts.map(
			(item) =>
				({
					...item,
					post: withTranslation(item.source, item.post, translate),
				}) as HomePost,
		),
	});
}

export async function loadHomePage(): Promise<PageData<HomePage>> {
	const locale = resolveLocale();
	const translated = await homeFor(locale);
	const result = await pageData((data) =>
		toHomePage(translated(data.home), data.x.freshness, locale),
	);
	if (result.state !== "ready") return result;
	const { snapshot } = result;
	return {
		...result,
		snapshot: { ...snapshot, posts: withoutSummaries(snapshot.posts) },
	};
}

/** The home page's posts, and a ticker's own numbers, after a change of source or pick. */
export async function loadHomeSelection(
	scope: HomeScope,
	pick: HomePick | null,
): Promise<HomeSelection> {
	const state = await loadStore({ wait: true });
	if (state.kind !== "ready") throw new Error("Trader posts are unavailable");
	const locale = resolveLocale();
	const translated = await homeFor(locale);
	const selection = selectHome(
		translated(state.data.home),
		scope,
		pick,
		locale,
	);
	return { ...selection, posts: withoutSummaries(selection.posts) };
}

/** The trader page's loader sums each listed trader up from their posts, from the same read. */
export async function loadTraderListPage(): Promise<
	PageData<LiveSnapshot & { traderPosts: SavedPost[] }>
> {
	return pageData((data) => ({ ...data.x, traderPosts: data.traderPosts }));
}

/** The summaries are Chinese, so only a reader in Chinese is sent them. */
export async function loadRedditPage(): Promise<PageData<RedditSnapshot>> {
	const translate = await translationsFor(resolveLocale());
	const result = await pageData(({ reddit }) => ({
		...reddit,
		posts: reddit.posts.map((post) =>
			withTranslation("reddit", post, translate),
		),
	}));
	if (result.state !== "ready" || resolveLocale() === "zh") return result;
	return {
		...result,
		snapshot: {
			...result.snapshot,
			posts: result.snapshot.posts.map(
				({ summary: _summary, ...post }) => post,
			),
		},
	};
}

/** The summaries are Chinese, so only a reader in Chinese is sent them. */
export async function loadYouTubePage(): Promise<PageData<YouTubeSnapshot>> {
	const translate = await translationsFor(resolveLocale());
	const result = await pageData(({ youtube, avatars }) => ({
		...youtube,
		posts: youtube.posts.map((post) =>
			withTranslation(
				"youtube",
				avatars[youtubeAvatarKey(post.channelId)]
					? { ...post, avatar: youtubeAvatarPath(post.channelId) }
					: post,
				translate,
			),
		),
	}));
	if (result.state !== "ready" || resolveLocale() === "zh") return result;
	return {
		...result,
		snapshot: {
			...result.snapshot,
			posts: result.snapshot.posts.map(
				({ summary: _summary, ...post }) => post,
			),
		},
	};
}
