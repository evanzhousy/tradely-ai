/**
 * Rebuilds the saved options-trader snapshot from Tradely's own feed, which reads the "Tradely Posts"
 * database in Notion: the most-viewed X posts of the last 21 days, and a trader list built from every
 * author with a visible post on X or Reddit. Each saved post's views, likes and reposts are then
 * re-read from FxTwitter's public mirror of X, which needs no login. It also saves the Reddit page's
 * published posts from that page's own feed.
 *
 *   pnpm --filter web options-traders:sync [--feed <url or JSON file>] [--reddit-feed <url or JSON file>]
 *
 * Nothing is written if the feed's last Notion read failed or is more than two hours old, or if the
 * mirror answers for fewer than half the posts. A number the mirror cannot read keeps the feed's
 * value, and the run says how many those were. A post the mirror cannot read is dropped only when
 * X's own embed endpoint says it is gone. A picture is saved only for the author of a saved X post,
 * and only from X's image host; everyone else shows an initial. Last, it saves X's own data for the
 * most-viewed posts, for the page's embeds (see sync-x-embeds.ts). The output is committed: building
 * or running Tradely never needs Notion.
 */
import { execFileSync } from "node:child_process";
import {
	mkdirSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

import {
	compareTraders,
	type TraderProfile,
	topPostsByViews,
} from "../src/features/options-traders/model";
import { syncXEmbeds } from "./sync-x-embeds";

const DEFAULT_FEED = "https://www.tradely.ai/api/options-traders";
const REDDIT_FEED = "https://www.tradely.ai/api/reddit-options";
const MIRROR = "https://api.fxtwitter.com";
const AVATAR_HOST = "pbs.twimg.com";
const MAX_READ_AGE_MS = 2 * 60 * 60 * 1000;
const MIRROR_SPACING_MS = 300;
const MAX_AVATAR_BYTES = 200_000;
const AVATAR_TIMEOUT_MS = 10_000;

const webRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const dataDirectory = join(webRoot, "src/features/options-traders/data");
const avatarDirectory = join(webRoot, "public/options-traders/avatars");
const AVATAR_PATH = "/options-traders/avatars";

const args = process.argv.slice(2);
if (args.includes("--source")) {
	throw new Error(
		"The sync reads Notion through Tradely's feed now; drop --source.",
	);
}
const feedFlag = args.indexOf("--feed");
const feedLocation =
	feedFlag === -1 ? `${DEFAULT_FEED}?sync=${Date.now()}` : args[feedFlag + 1];
if (!feedLocation) throw new Error("Pass --feed <url or JSON file>");

const timestamp = z.iso.datetime({ offset: true });
const moment = z.union([timestamp, z.iso.date()]);
const metric = z.number().int().nonnegative().nullable();
/** A language code, or "other" for one Tradely Posts doesn't name and a post without one. */
const languageCode = z.string().regex(/^(?:[a-z]{2,3}|other)$/);
const topic = z.enum(["technicals", "fundamentals", "options_flow"]);

/** Explicit field lists, the same as the feed's: a field it adds later stays out until someone adds it here. */
const postSchema = z.object({
	id: z.string().regex(/^\d{15,25}$/),
	handle: z.string().regex(/^[a-zA-Z0-9_]{1,15}$/),
	url: z.url(),
	postedAt: timestamp,
	digestDate: z.iso.date().nullable(),
	capturedAt: moment.nullable(),
	metricsCapturedAt: moment.nullable(),
	text: z.string().min(1).max(20_000),
	language: languageCode,
	topic: topic.nullable(),
	tickers: z.array(z.string().min(1).max(30)),
	structure: z.string().max(100),
	bias: z.string().max(50),
	views: metric,
	likes: metric,
	reposts: metric,
});
/**
 * A trader as the feed lists them. Tradely Posts has no rank, follower count or description, so
 * those stay optional: a card shows each only when a profile has it.
 */
const profileSchema = z.object({
	platform: z.enum(["x.com", "reddit.com"]),
	handle: z.string().regex(/^[a-zA-Z0-9_-]{1,20}$/),
	name: z.string().min(1).max(100),
	profileUrl: z.url(),
	avatar: z.string().nullable(),
	/** X's link to the picture, only for authors of saved X posts; never written out. */
	avatarSource: z.url().optional(),
	languages: z.array(languageCode),
	topics: z.array(topic),
	postCount: z.number().int().positive(),
	latestPostedAt: timestamp,
	topViews: metric,
	topLikes: metric,
	type: z.enum(["individual", "institutional"]).optional(),
	description: z.string().min(1).max(400).optional(),
	focus: z.array(z.string().min(1).max(40)).optional(),
	cadence: z.string().nullable().optional(),
	activity: z.string().min(1).optional(),
	followers: metric.optional(),
	followersAsOf: z.union([z.iso.date(), z.literal("")]).optional(),
	rank: z.number().int().min(1).optional(),
});
const feedSchema = z.object({
	version: z.literal(1),
	digestWindow: z.object({ from: z.iso.date(), to: z.iso.date() }),
	freshness: z.object({
		dataSyncedAt: timestamp,
		sourceUpdatedAt: timestamp.nullable(),
		lastAttemptedAt: timestamp.nullable(),
		status: z.literal("success"),
	}),
	posts: z.array(postSchema),
	profiles: z.array(profileSchema).min(10),
});

async function readFeed() {
	const body = feedLocation.startsWith("https://")
		? await fetch(feedLocation, {
				headers: { accept: "application/json" },
			}).then((response) => {
				if (response.status !== 200) {
					throw new Error(
						`The feed answered ${response.status}; nothing written.`,
					);
				}
				return response.json();
			})
		: JSON.parse(readFileSync(feedLocation, "utf8"));
	const raw = z
		.looseObject({ freshness: z.looseObject({ status: z.string() }) })
		.parse(body);
	// A failed read returns the last good data, which may have no trader list at all.
	if (raw.freshness.status !== "success") {
		throw new Error(
			`The feed's last Notion read ended "${raw.freshness.status}"; the server log names the reason (for example source_schema_changed or source_not_shared). Nothing written.`,
		);
	}
	if (!("profiles" in raw)) {
		throw new Error(
			"The feed fell back to the saved snapshot, so Notion was not read; nothing written.",
		);
	}
	const feed = feedSchema.parse(raw);
	const age = Date.now() - Date.parse(feed.freshness.dataSyncedAt);
	if (age > MAX_READ_AGE_MS) {
		throw new Error(
			`The feed's last Notion read is ${Math.round(age / 60_000)} minutes old; nothing written.`,
		);
	}
	return feed;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The mirror answers 5xx, 429 and even 404 intermittently; an unknown account is a redirect. */
async function mirror(path: string): Promise<Record<string, unknown> | null> {
	for (let attempt = 0; attempt < 4; attempt += 1) {
		if (attempt) await sleep(2_000 * 2 ** attempt);
		await sleep(MIRROR_SPACING_MS);
		try {
			const response = await fetch(`${MIRROR}/${path}`, {
				redirect: "manual",
				headers: { "user-agent": "tradely-options-traders-sync" },
			});
			if (response.status === 200) {
				return z.looseObject({}).parse(await response.json());
			}
			if (
				response.status !== 404 &&
				response.status !== 429 &&
				response.status < 500
			) {
				return null;
			}
		} catch {
			// Retried; a post the mirror never answers keeps the feed's numbers.
		}
	}
	return null;
}

const count = (value: unknown) =>
	typeof value === "number" && Number.isInteger(value) && value >= 0
		? value
		: null;
const field = (body: Record<string, unknown> | null, key: string) =>
	body && typeof body[key] === "object" && body[key] !== null
		? (body[key] as Record<string, unknown>)
		: null;

/**
 * X's public embed endpoint, which needs no login: 404 or 403 means the post was deleted or its
 * account is suspended or private. Anything else is unknown, and an unknown post stays.
 */
async function existsOnX(url: string): Promise<boolean | null> {
	try {
		const response = await fetch(
			`https://publish.x.com/oembed?omit_script=1&url=${encodeURIComponent(url)}`,
			{ headers: { "user-agent": "tradely-options-traders-sync" } },
		);
		if (response.status === 200) return true;
		if (response.status === 404 || response.status === 403) return false;
	} catch {
		// Unknown: the post stays.
	}
	return null;
}

/** A copy of an author's picture from X's own image host, or null to show their initial. */
async function fetchAvatar(
	source: string,
): Promise<{ bytes: Buffer; ext: "jpg" | "png" } | null> {
	try {
		const url = new URL(source);
		if (url.protocol !== "https:" || url.hostname !== AVATAR_HOST) return null;
		const response = await fetch(url, {
			signal: AbortSignal.timeout(AVATAR_TIMEOUT_MS),
		});
		const type = response.headers.get("content-type") ?? "";
		const ext =
			type === "image/png" ? "png" : type === "image/jpeg" ? "jpg" : null;
		if (!response.ok || !ext) return null;
		const bytes = Buffer.from(await response.arrayBuffer());
		return bytes.length <= MAX_AVATAR_BYTES ? { bytes, ext } : null;
	} catch {
		return null;
	}
}

const feed = await readFeed();
const today = new Date().toISOString().slice(0, 10);
const { from, to } = feed.digestWindow;

const listedOnX = new Set(
	feed.profiles
		.filter((profile) => profile.platform === "x.com")
		.map((profile) => profile.handle.toLowerCase()),
);
const inWindow = feed.posts.filter(
	(post) =>
		listedOnX.has(post.handle.toLowerCase()) &&
		post.postedAt.slice(0, 10) >= from &&
		post.postedAt.slice(0, 10) <= to,
);

let postsMeasured = 0;
const droppedPosts: string[] = [];
const measured: z.infer<typeof postSchema>[] = [];
const deletedPosts: string[] = [];
for (const post of inWindow) {
	const tweet = field(
		await mirror(`${post.handle}/status/${post.id}`),
		"tweet",
	);
	if (!tweet) {
		// The mirror also fails on live posts, so only X's own embed endpoint decides a post is gone.
		if ((await existsOnX(post.url)) === false) {
			deletedPosts.push(`${post.handle}/${post.id}`);
		} else {
			measured.push(post);
		}
		continue;
	}
	const author = String(field(tweet, "author")?.screen_name ?? "");
	if (author.toLowerCase() !== post.handle.toLowerCase() || tweet.replying_to) {
		droppedPosts.push(`${post.handle}/${post.id}`);
		continue;
	}
	postsMeasured += 1;
	measured.push({
		...post,
		views: count(tweet.views),
		likes: count(tweet.likes),
		reposts: count(tweet.retweets),
		metricsCapturedAt: today,
	});
}
// An outage on the mirror would quietly freeze every number, so it stops the run instead.
if (postsMeasured < inWindow.length / 2) {
	throw new Error(
		`The X mirror answered for ${postsMeasured} of ${inWindow.length} posts; nothing written.`,
	);
}
// The same rule as the live feed: at most three posts per author, then the most-viewed 300.
const posts = topPostsByViews(measured);

/** Each saved author's best re-read views, so a card never shows fewer than its own post. */
const savedTopViews = new Map<string, number>();
for (const post of posts) {
	const key = post.handle.toLowerCase();
	if (post.views !== null && post.views > (savedTopViews.get(key) ?? -1)) {
		savedTopViews.set(key, post.views);
	}
}

mkdirSync(dataDirectory, { recursive: true });
const profilesPath = join(dataDirectory, "profiles.json");
const postsPath = join(dataDirectory, "posts.json");

mkdirSync(avatarDirectory, { recursive: true });
const avatarFiles = new Set(readdirSync(avatarDirectory));
const savedAvatar = (handle: string) => {
	const stem = `x-${handle.toLowerCase()}`;
	return ["jpg", "png"]
		.map((ext) => `${stem}.${ext}`)
		.find((file) => avatarFiles.has(file));
};

/** Written only after every check above has passed. */
const newAvatars: { file: string; bytes: Buffer }[] = [];
let avatarsUnread = 0;
const profiles: TraderProfile[] = [];
for (const { avatarSource, ...profile } of feed.profiles) {
	const key = profile.handle.toLowerCase();
	const onX = profile.platform === "x.com";
	const hasSavedPost = onX && savedTopViews.has(key);
	let file = hasSavedPost ? savedAvatar(profile.handle) : undefined;
	if (hasSavedPost && !file && avatarSource) {
		const avatar = await fetchAvatar(avatarSource);
		if (avatar) {
			file = `x-${key}.${avatar.ext}`;
			newAvatars.push({ file, bytes: avatar.bytes });
			avatarFiles.add(file);
		} else {
			avatarsUnread += 1;
		}
	}
	const reread = onX ? savedTopViews.get(key) : undefined;
	profiles.push({
		...profile,
		topViews:
			reread !== undefined && reread > (profile.topViews ?? -1)
				? reread
				: profile.topViews,
		avatar: file ? `${AVATAR_PATH}/${file}` : null,
	});
}
profiles.sort(compareTraders);

for (const { file, bytes } of newAvatars) {
	writeFileSync(join(avatarDirectory, file), bytes);
}
// Only authors of saved X posts keep a picture; every other file goes, YouTube and Reddit ones too.
const published = new Set(
	profiles.flatMap((profile) =>
		profile.avatar ? [profile.avatar.split("/").pop()] : [],
	),
);
const avatarsRemoved = [...avatarFiles].filter((file) => !published.has(file));
for (const file of avatarsRemoved) rmSync(join(avatarDirectory, file));

writeFileSync(profilesPath, `${JSON.stringify(profiles, null, "\t")}\n`);
writeFileSync(
	postsPath,
	`${JSON.stringify(
		{
			version: 1,
			digestWindow: { from, to },
			freshness: feed.freshness,
			posts,
		},
		null,
		"\t",
	)}\n`,
);
/**
 * The Reddit page's saved copy, so readers without JavaScript and a failed live read still see the
 * visible posts. Only rows left visible in Tradely Posts (`Hidden` unticked) reach the feed. A
 * failure here leaves the old file and does not stop the X refresh above.
 */
const redditPostSchema = z.object({
	id: z.string().regex(/^[a-z0-9]{3,12}$/),
	url: z.url(),
	subreddit: z.string().regex(/^[A-Za-z0-9_]{2,21}$/),
	author: z.string().regex(/^[A-Za-z0-9_-]{3,20}$/),
	title: z.string().min(1).max(300),
	summary: z.string().min(1).max(500),
	postedAt: moment,
	score: metric,
	comments: metric,
	metricsCapturedAt: moment.nullable(),
	language: languageCode,
	topic: topic.nullable(),
	tickers: z.array(z.string().min(1).max(30)),
	structure: z.string().max(100),
});
const redditFeedSchema = z.object({
	version: z.literal(1),
	freshness: z.object({
		dataSyncedAt: timestamp,
		sourceUpdatedAt: timestamp.nullable(),
		lastAttemptedAt: timestamp.nullable(),
		status: z.literal("success"),
	}),
	posts: z.array(redditPostSchema),
});
const redditPostsPath = join(dataDirectory, "reddit-posts.json");
const redditFlag = args.indexOf("--reddit-feed");
const redditLocation =
	redditFlag === -1
		? `${REDDIT_FEED}?sync=${Date.now()}`
		: args[redditFlag + 1];
let redditSummary: string;
try {
	if (!redditLocation) throw new Error("Pass --reddit-feed <url or JSON file>");
	const body = redditLocation.startsWith("https://")
		? await fetch(redditLocation, {
				headers: { accept: "application/json" },
			}).then((response) => {
				if (response.status !== 200) {
					throw new Error(`the feed answered ${response.status}`);
				}
				return response.json();
			})
		: JSON.parse(readFileSync(redditLocation, "utf8"));
	const reddit = redditFeedSchema.parse(body);
	const age = Date.now() - Date.parse(reddit.freshness.dataSyncedAt);
	if (age > MAX_READ_AGE_MS) {
		throw new Error(
			`its last Notion read is ${Math.round(age / 60_000)} minutes old`,
		);
	}
	writeFileSync(redditPostsPath, `${JSON.stringify(reddit, null, "\t")}\n`);
	redditSummary = `Reddit: ${reddit.posts.length} visible posts saved.`;
} catch (error) {
	redditSummary = `Reddit: saved copy left unchanged (${error instanceof Error ? error.message : String(error)}).`;
}

// The most-viewed posts' X data, for the page's embeds. A failure keeps last week's file.
let embedsSummary: string;
try {
	embedsSummary = await syncXEmbeds();
} catch (error) {
	embedsSummary = `X embeds: saved copy left unchanged (${error instanceof Error ? error.message : String(error)}).`;
}
const embedsPath = join(dataDirectory, "x-embeds.json");

execFileSync(
	"pnpm",
	[
		"exec",
		"biome",
		"format",
		"--write",
		profilesPath,
		postsPath,
		redditPostsPath,
		embedsPath,
	],
	{
		cwd: webRoot,
		stdio: "inherit",
	},
);

const onReddit = profiles.filter(
	(profile) => profile.platform === "reddit.com",
).length;
console.log(
	[
		`Posts ${from} to ${to}: ${posts.length} saved, ${postsMeasured} re-measured on the mirror, ${inWindow.length - postsMeasured - droppedPosts.length - deletedPosts.length} kept their last numbers.`,
		droppedPosts.length
			? `Left out (reply or different author on X): ${droppedPosts.join(", ")}.`
			: "",
		deletedPosts.length
			? `Left out (deleted on X, or the account is private or suspended): ${deletedPosts.join(", ")}.`
			: "",
		`Traders: ${profiles.length} listed, ${profiles.length - onReddit} on X and ${onReddit} on Reddit.`,
		`Avatars: ${published.size} published, ${newAvatars.length} added, ${avatarsRemoved.length} removed${avatarsRemoved.length ? ` (${avatarsRemoved.length > 20 ? `${avatarsRemoved.slice(0, 20).join(", ")} and ${avatarsRemoved.length - 20} more` : avatarsRemoved.join(", ")})` : ""}${avatarsUnread ? `; ${avatarsUnread} could not be read from X and show an initial` : ""}.`,
		redditSummary,
		embedsSummary,
	]
		.filter(Boolean)
		.join("\n"),
);
