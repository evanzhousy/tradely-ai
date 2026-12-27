import { z } from "zod";

/**
 * Reads Notion through the read-only integration. A read either passes every check or throws a
 * `SourceUnavailable`, so the store keeps its last good data and an honest status.
 */

/** Fixed official origin: nothing in a request can choose a URL. */
const NOTION_ORIGIN = "https://api.notion.com/v1";
const NOTION_VERSION = "2026-03-11";

/** Notion allows about three requests per second; this keeps a read under that. */
const REQUEST_SPACING_MS = 350;
const MAX_ROWS = 5_000;

export type Health = "partial" | "failed";

export class SourceUnavailable extends Error {
	constructor(
		readonly health: Health,
		readonly code: string,
		readonly retryAfterMs = 0,
	) {
		super(code);
	}
}

export const richText = z.array(z.object({ plain_text: z.string() }));
const propertySchema = z.object({
	type: z.string(),
	title: richText.optional(),
	rich_text: richText.optional(),
	url: z.string().nullable().optional(),
	number: z.number().nullable().optional(),
	checkbox: z.boolean().optional(),
	date: z.object({ start: z.string() }).nullable().optional(),
	select: z.object({ name: z.string() }).nullable().optional(),
	multi_select: z.array(z.object({ name: z.string() })).optional(),
});
type NotionProperty = z.infer<typeof propertySchema>;

export const pictureSchema = z.object({
	width: z.number().int().positive(),
	height: z.number().int().positive(),
});
export const rowSchema = z.object({
	object: z.literal("page"),
	/** Only a Neon row has one; the Notion backup never stored pictures. */
	picture: pictureSchema.optional(),
	properties: z.record(z.string(), propertySchema),
	in_trash: z.boolean().optional(),
	is_archived: z.boolean().optional(),
	archived: z.boolean().optional(),
});
const listSchema = z.object({
	results: z.array(z.unknown()),
	has_more: z.boolean(),
	next_cursor: z.string().nullable(),
	request_status: z.object({ type: z.string() }).optional(),
});

export const plainText = (property: NotionProperty | undefined) =>
	(property?.rich_text ?? property?.title)
		?.map((part) => part.plain_text)
		.join("") ?? "";

/** `request` and `now` can be replaced to exercise a read without a real token. */
export function createNotionClient(
	token: string,
	signal: AbortSignal,
	request: typeof fetch = fetch,
	now: () => number = Date.now,
) {
	let lastRequestAt = 0;

	async function api(path: string, body?: object): Promise<unknown> {
		const wait = Math.max(0, lastRequestAt + REQUEST_SPACING_MS - now());
		if (wait > 0) {
			await new Promise((resolve) => setTimeout(resolve, wait));
		}
		signal.throwIfAborted();
		lastRequestAt = now();
		const response = await request(`${NOTION_ORIGIN}/${path}`, {
			method: body ? "POST" : "GET",
			redirect: "error",
			signal,
			headers: {
				Authorization: `Bearer ${token}`,
				"Notion-Version": NOTION_VERSION,
				"Content-Type": "application/json",
			},
			...(body ? { body: JSON.stringify(body) } : {}),
		});
		if (!response.ok) {
			const retryAfter = Number(response.headers.get("retry-after"));
			throw new SourceUnavailable(
				"failed",
				response.status === 429
					? "rate_limited"
					: // Notion answers 404 for a database it hasn't shared with the integration, too.
						response.status === 404
						? "source_not_shared"
						: "notion_unavailable",
				Number.isFinite(retryAfter) ? retryAfter * 1000 : 0,
			);
		}
		return response.json();
	}

	async function paginate(path: string, body?: object): Promise<unknown[]> {
		const rows: unknown[] = [];
		const seen = new Set<string>();
		let cursor: string | null = null;
		while (true) {
			const suffix =
				!body && cursor ? `&start_cursor=${encodeURIComponent(cursor)}` : "";
			const page = listSchema.parse(
				await api(
					`${path}${suffix}`,
					body
						? { ...body, ...(cursor ? { start_cursor: cursor } : {}) }
						: undefined,
				),
			);
			// Notion marks a result it capped; without this it looks complete.
			if (page.request_status?.type === "incomplete") {
				throw new SourceUnavailable("partial", "truncated_query");
			}
			rows.push(...page.results);
			if (rows.length > MAX_ROWS) {
				throw new SourceUnavailable("partial", "query_too_large");
			}
			if (!page.has_more) return rows;
			cursor = page.next_cursor;
			if (!cursor || seen.has(cursor)) {
				throw new SourceUnavailable("partial", "invalid_pagination");
			}
			seen.add(cursor);
		}
	}

	return {
		get: (path: string) => api(path),
		/** One page only, for a query that asks for a single row. */
		post: (path: string, body: object) => api(path, body),
		paginate,
	};
}

/** The `filter_properties` query string, so a read asks only for the fields it uses. */
export const fieldsQuery = (names: readonly string[]) =>
	names
		.map((name) => `filter_properties=${encodeURIComponent(name)}`)
		.join("&");
