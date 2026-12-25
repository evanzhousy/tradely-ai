import "@tanstack/react-start/server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { env } from "@tradely/env/server";
import { z } from "zod";
import type { Period, PostSort } from "./post-history.server";
import { BIASES, type PostFilters, TOPICS } from "./trader-data.server";

/**
 * The cursor that asks for the next page of a post search. It carries the whole search and is signed
 * for one account, so it can only continue that search: further pages use no credit, and changing
 * the ticker, period or anything else means a new search, which does.
 */

const LIFETIME_MS = 24 * 3_600_000;

const schema = z.object({
	/** When the cursor stops working. */
	e: z.number(),
	f: z.object({
		ticker: z.string().optional(),
		topic: z.enum(TOPICS as [string, ...string[]]).optional(),
		bias: z.enum(BIASES as [string, ...string[]]).optional(),
		source: z.enum(["x", "reddit"]).optional(),
		trader: z.string().optional(),
		languages: z.array(z.string()).optional(),
		from: z.number(),
		to: z.number(),
	}),
	s: z.enum(["latest", "views"]),
	/** Posts a page. */
	l: z.number(),
	/** The last post of the page before. */
	k: z.tuple([z.number(), z.number(), z.string()]),
	/** Posts shown so far, and every post that matches. */
	n: z.number(),
	t: z.number(),
	/** Posts shown so far on the credit in use. */
	c: z.number(),
});

export type PostCursor = Omit<z.infer<typeof schema>, "e" | "f" | "s"> & {
	f: PostFilters & Period;
	s: PostSort;
};

/** Without the site's secret (local previews), cursors last as long as the process. */
const key = createHmac("sha256", env.NEON_AUTH_COOKIE_SECRET ?? randomBytes(32))
	.update("tradely-mcp-cursor")
	.digest();

const sign = (body: string, account: string | null) =>
	createHmac("sha256", key)
		.update(`${account ?? ""}\n${body}`)
		.digest()
		.subarray(0, 16);

export function sealCursor(cursor: PostCursor, account: string | null): string {
	const body = Buffer.from(
		JSON.stringify({ ...cursor, e: Date.now() + LIFETIME_MS }),
	).toString("base64url");
	return `${body}.${sign(body, account).toString("base64url")}`;
}

/** The search a cursor continues, or null when it is changed, expired or another account's. */
export function openCursor(
	value: string,
	account: string | null,
): PostCursor | null {
	const [body, signature, ...extra] = value.trim().split(".");
	if (!body || !signature || extra.length) return null;
	const given = Buffer.from(signature, "base64url");
	const expected = sign(body, account);
	if (given.length !== expected.length || !timingSafeEqual(given, expected))
		return null;
	const parsed = schema.safeParse(
		JSON.parse(Buffer.from(body, "base64url").toString()),
	);
	if (!parsed.success || parsed.data.e < Date.now()) return null;
	return parsed.data as PostCursor;
}
