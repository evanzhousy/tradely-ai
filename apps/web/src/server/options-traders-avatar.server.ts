import { loadStore } from "./options-traders-store.server";

const HANDLE = /^[A-Za-z0-9_]{1,15}$/;
/** X's own image host; any other link in Tradely Posts is never fetched. */
const AVATAR_HOST = "pbs.twimg.com";
const SIZE_SUFFIX =
	/_(?:normal|bigger|mini|x96|200x200|400x400)(\.[A-Za-z]+)?$/;
const IMAGE_TYPES = new Set([
	"image/jpeg",
	"image/png",
	"image/webp",
	"image/gif",
]);
const MAX_BYTES = 256 * 1024;
const FETCH_TIMEOUT_MS = 4_000;

const noImage = (status: number, sMaxAge: number) =>
	new Response(null, {
		status,
		headers: {
			"Cache-Control": `public, max-age=0, s-maxage=${sMaxAge}`,
			"X-Content-Type-Options": "nosniff",
		},
	});

/**
 * The 200 px picture X holds for this handle, fetched from the link Tradely Posts gave in the last
 * read. A page shows the trader's initial when this answers anything but an image.
 */
export async function avatarResponse(handle: string): Promise<Response> {
	if (!HANDLE.test(handle)) return noImage(404, 3600);
	// Never waits and never starts a read: an image request only looks at what is stored.
	const state = await loadStore({ wait: false });
	if (state.kind !== "ready") return noImage(404, 60);
	const source = state.data.avatars[handle.toLowerCase()];
	if (!source || !URL.canParse(source)) return noImage(404, 3600);
	const url = new URL(source);
	if (
		url.protocol !== "https:" ||
		url.hostname !== AVATAR_HOST ||
		url.port !== "" ||
		url.username !== "" ||
		!url.pathname.startsWith("/profile_images/")
	) {
		return noImage(404, 3600);
	}
	url.pathname = url.pathname.replace(SIZE_SUFFIX, "_200x200$1");
	url.search = "";
	url.hash = "";

	let upstream: Response;
	try {
		upstream = await fetch(url, {
			redirect: "error",
			signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
			headers: { Accept: [...IMAGE_TYPES].join(", ") },
		});
	} catch {
		return noImage(502, 300);
	}
	const type = upstream.headers.get("content-type")?.split(";")[0]?.trim();
	const length = Number(upstream.headers.get("content-length") ?? 0);
	if (
		!upstream.ok ||
		!upstream.body ||
		!type ||
		!IMAGE_TYPES.has(type) ||
		length > MAX_BYTES
	) {
		await upstream.body?.cancel().catch(() => {});
		return noImage(upstream.status === 404 ? 404 : 502, 3600);
	}

	const chunks: Uint8Array[] = [];
	let size = 0;
	const reader = upstream.body.getReader();
	try {
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			size += value.byteLength;
			if (size > MAX_BYTES) {
				await reader.cancel();
				return noImage(502, 3600);
			}
			chunks.push(value);
		}
	} catch {
		return noImage(502, 300);
	}
	const image = new Uint8Array(size);
	let offset = 0;
	for (const chunk of chunks) {
		image.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return new Response(image, {
		headers: {
			"Content-Type": type,
			"Content-Length": String(size),
			"Cache-Control":
				"public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800",
			"X-Content-Type-Options": "nosniff",
			"Content-Security-Policy": "default-src 'none'; sandbox",
		},
	});
}
