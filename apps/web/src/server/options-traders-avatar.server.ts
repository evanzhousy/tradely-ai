import { createDb, tradelyPost } from "@tradely/db";
import { env } from "@tradely/env/server";
import { and, eq } from "drizzle-orm";
import {
	forgetMissingAvatar,
	loadStore,
	rememberMissingAvatar,
	youtubeAvatarKey,
} from "./options-traders-store.server";

const HANDLE = /^[A-Za-z0-9_]{1,15}$/;
/** X's own image host; any other link in Tradely Posts is never fetched. */
const AVATAR_HOST = "pbs.twimg.com";
const YOUTUBE_AVATAR_HOST = "yt3.ggpht.com";
const YOUTUBE_VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
/** 640 px wide, which not every video has, then the 480 px one each has. */
const YOUTUBE_THUMBNAILS = ["sddefault", "hqdefault"];
const SIZE_SUFFIX =
	/_(?:normal|bigger|mini|x96|200x200|400x400)(\.[A-Za-z]+)?$/;
const IMAGE_TYPES = new Set([
	"image/jpeg",
	"image/png",
	"image/webp",
	"image/gif",
]);
const MAX_BYTES = 256 * 1024;
/** Reddit's 640 px screenshots can pass the limit an avatar has. */
const MAX_PICTURE_BYTES = 1024 * 1024;
const FETCH_TIMEOUT_MS = 4_000;
/** X's image host sometimes answers 404 for a picture it serves a moment later. */
const RETRY_DELAY_MS = 300;
/** A picture that isn't there is asked for again after this, in case X has it again. */
const MISSING_S_MAXAGE = 300;

const noImage = (status: number, sMaxAge: number) =>
	new Response(null, {
		status,
		headers: {
			"Cache-Control": `public, max-age=0, s-maxage=${sMaxAge}`,
			"X-Content-Type-Options": "nosniff",
		},
	});

const imageResponse = ({ type, image }: Extract<Fetched, { kind: "image" }>) =>
	new Response(image, {
		headers: {
			"Content-Type": type,
			"Content-Length": String(image.byteLength),
			"Cache-Control":
				"public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800",
			"X-Content-Type-Options": "nosniff",
			"Content-Security-Policy": "default-src 'none'; sandbox",
		},
	});

type Fetched =
	| { kind: "image"; type: string; image: Uint8Array<ArrayBuffer> }
	| { kind: "missing" }
	| { kind: "failed"; sMaxAge: number };

/** One request to an image host this server chose: the picture, a 404, or any other failure. */
export async function fetchImage(
	url: string,
	maxBytes = MAX_BYTES,
): Promise<Fetched> {
	let upstream: Response;
	try {
		upstream = await fetch(url, {
			redirect: "error",
			signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
			headers: { Accept: [...IMAGE_TYPES].join(", ") },
		});
	} catch {
		return { kind: "failed", sMaxAge: 300 };
	}
	const type = upstream.headers.get("content-type")?.split(";")[0]?.trim();
	const length = Number(upstream.headers.get("content-length") ?? 0);
	if (
		!upstream.ok ||
		!upstream.body ||
		!type ||
		!IMAGE_TYPES.has(type) ||
		length > maxBytes
	) {
		await upstream.body?.cancel().catch(() => {});
		return upstream.status === 404
			? { kind: "missing" }
			: { kind: "failed", sMaxAge: 3600 };
	}

	const chunks: Uint8Array[] = [];
	let size = 0;
	const reader = upstream.body.getReader();
	try {
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			size += value.byteLength;
			if (size > maxBytes) {
				await reader.cancel();
				return { kind: "failed", sMaxAge: 3600 };
			}
			chunks.push(value);
		}
	} catch {
		return { kind: "failed", sMaxAge: 300 };
	}
	const image = new Uint8Array(size);
	let offset = 0;
	for (const chunk of chunks) {
		image.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return { kind: "image", type, image };
}

/**
 * The 200 px picture X holds for this handle, fetched from the link Tradely Posts gave in the last
 * read. A 404 is asked again once, then at the size the link names, before the route answers 404.
 * The store records a 404 answer against the link, and a picture clears the link's 404s. A page shows
 * the trader's initial when this answers anything but an image.
 */
export async function avatarResponse(handle: string): Promise<Response> {
	if (!HANDLE.test(handle)) return noImage(404, 3600);
	// Never waits and never starts a read: an image request only looks at what is stored.
	const state = await loadStore({ wait: false });
	if (state.kind !== "ready") return noImage(404, 60);
	const source = state.data.avatars[handle.toLowerCase()];
	if (!source || !URL.canParse(source)) return noImage(404, MISSING_S_MAXAGE);
	const stored = new URL(source);
	if (
		stored.protocol !== "https:" ||
		stored.hostname !== AVATAR_HOST ||
		stored.port !== "" ||
		stored.username !== "" ||
		!stored.pathname.startsWith("/profile_images/")
	) {
		return noImage(404, 3600);
	}
	stored.search = "";
	stored.hash = "";
	const sized = new URL(stored);
	sized.pathname = stored.pathname.replace(SIZE_SUFFIX, "_200x200$1");
	const attempts = [sized.href, sized.href];
	if (stored.href !== sized.href) attempts.push(stored.href);

	for (const [index, url] of attempts.entries()) {
		if (index > 0) {
			await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
		}
		const fetched = await fetchImage(url);
		if (fetched.kind === "failed") return noImage(502, fetched.sMaxAge);
		if (fetched.kind === "image") {
			forgetMissingAvatar(source);
			return imageResponse(fetched);
		}
	}
	await rememberMissingAvatar(source);
	return noImage(404, MISSING_S_MAXAGE);
}

/** The picture YouTube holds for a channel, from the link Tradely Posts gave in the last read. */
export async function youtubeAvatarResponse(
	channel: string,
): Promise<Response> {
	if (channel.length > 100) return noImage(404, 3600);
	const state = await loadStore({ wait: false });
	if (state.kind !== "ready") return noImage(404, 60);
	const source = state.data.avatars[youtubeAvatarKey(channel)];
	if (!source || !URL.canParse(source)) return noImage(404, MISSING_S_MAXAGE);
	const { protocol, host, username } = new URL(source);
	if (
		protocol !== "https:" ||
		host !== YOUTUBE_AVATAR_HOST ||
		username !== ""
	) {
		return noImage(404, 3600);
	}
	const fetched = await fetchImage(source);
	if (fetched.kind === "image") return imageResponse(fetched);
	return fetched.kind === "missing"
		? noImage(404, MISSING_S_MAXAGE)
		: noImage(502, fetched.sMaxAge);
}

/** YouTube's thumbnail for a video Tradely lists; any other video's id is answered 404 unasked. */
export async function youtubeThumbnailResponse(
	videoId: string,
): Promise<Response> {
	if (!YOUTUBE_VIDEO_ID.test(videoId)) return noImage(404, 3600);
	const state = await loadStore({ wait: false });
	if (state.kind !== "ready") return noImage(404, 60);
	const { youtube, home } = state.data;
	const listed =
		youtube.posts.some((post) => post.id === videoId) ||
		home.posts.some(
			(item) => item.source === "youtube" && item.post.id === videoId,
		);
	if (!listed) return noImage(404, MISSING_S_MAXAGE);
	for (const name of YOUTUBE_THUMBNAILS) {
		const fetched = await fetchImage(
			`https://i.ytimg.com/vi/${videoId}/${name}.jpg`,
		);
		if (fetched.kind === "image") return imageResponse(fetched);
		if (fetched.kind === "failed") return noImage(502, fetched.sMaxAge);
	}
	return noImage(404, MISSING_S_MAXAGE);
}

const POST_ID = /^(?:x:\d{15,25}|reddit:[a-z0-9]{3,12})$/;

/** The address to fetch for a stored picture link, or null when it isn't X's or Reddit's own host. */
function pictureSource(link: string): string | null {
	if (!URL.canParse(link)) return null;
	const url = new URL(link);
	if (url.protocol !== "https:" || url.port !== "" || url.username !== "") {
		return null;
	}
	if (url.hostname === "pbs.twimg.com" && url.pathname.startsWith("/media/")) {
		// X's own 680 px size, wide enough for a card on a sharp screen.
		url.search = "?name=small";
		return url.href;
	}
	// Reddit signs each size, so its link is used as stored.
	return url.hostname === "preview.redd.it" ||
		url.hostname === "external-preview.redd.it"
		? url.href
		: null;
}

/** The first picture of a visible X or Reddit post, from the link stored with the post. */
export async function postPictureResponse(postId: string): Promise<Response> {
	if (!POST_ID.test(postId) || !env.DATABASE_URL) return noImage(404, 3600);
	let link: string | null | undefined;
	try {
		const [row] = await createDb()
			.select({ link: tradelyPost.mediaUrl })
			.from(tradelyPost)
			.where(and(eq(tradelyPost.postId, postId), eq(tradelyPost.hidden, false)))
			.limit(1);
		link = row?.link;
	} catch (error) {
		console.error("Post picture link not read", error);
		return noImage(502, 60);
	}
	const source = link ? pictureSource(link) : null;
	if (!source) return noImage(404, MISSING_S_MAXAGE);
	const fetched = await fetchImage(source, MAX_PICTURE_BYTES);
	if (fetched.kind === "image") return imageResponse(fetched);
	return fetched.kind === "missing"
		? noImage(404, MISSING_S_MAXAGE)
		: noImage(502, fetched.sMaxAge);
}
