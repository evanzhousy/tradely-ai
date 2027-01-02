import "@tanstack/react-start/server-only";
import { createHash } from "node:crypto";
import { getCache } from "@vercel/functions";
import { z } from "zod";

/**
 * A large value kept in Vercel's Runtime Cache as many small parts, so a save writes only the parts
 * that changed. The Runtime Cache bills every 8 KB written, changed or not.
 *
 * A part's key is made from its content, so a part is never overwritten: a changed one gets a new key
 * and the old one expires. The index names the parts that make up the value and is written last, so a
 * reader finds the value from before a save or the one after it, never a mix of the two.
 */

/** How long the cache keeps an index or a part after it was written. */
const TTL_SECONDS = 14 * 86_400;
/** An unchanged part is written again at half that age, so it never expires under a live index. */
const REWRITE_MS = (TTL_SECONDS * 1000) / 2;
/** The Runtime Cache keeps items up to 2 MB. */
const MAX_CACHE_BYTES = 1_900_000;
const TAGS = ["options-traders"];

export type Parts = Record<string, unknown>;

/**
 * How new a value is: when it was read from its source, then when a read last failed. An older value
 * never replaces a newer one.
 */
export type Age = readonly [readAt: number, attemptedAt: number];

const isNewer = (a: Age, b: Age) =>
	a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);

const indexSchema = z.object({
	age: z.tuple([z.number(), z.number()]),
	/** What changes with every read, kept here so it costs one small write. */
	head: z.unknown(),
	parts: z.record(
		z.string(),
		z.object({ hash: z.string(), writtenAt: z.number() }),
	),
});

const lostSchema = z.array(z.string());

const hashOf = (json: string) =>
	createHash("sha256").update(json).digest("hex").slice(0, 32);

/** The same object with its keys in order, so equal content is always written the same way. */
export const inKeyOrder = <Value>(record: Record<string, Value>) =>
	Object.fromEntries(
		Object.entries(record).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
	);

/** The UTC day a post belongs to: new posts change only the last days' parts. */
export const dayPart = (postedAt: string | Date) =>
	`day/${new Date(postedAt).toISOString().slice(0, 10)}`;

export function changedPartsCache(key: string) {
	const cache = getCache({ namespace: "tradely" });
	/** Names the parts a reader could not find, so the next save writes them, whichever instance it's on. */
	const lostKey = `${key}/lost`;
	const partKey = (name: string, hash: string) => `${key}/${name}/${hash}`;
	/** This instance's copy of each part, so it only fetches the parts it doesn't have. */
	let held = new Map<string, unknown>();

	/** The cache answers null for a slow or failed request too, so a miss is asked for once more. */
	const read = async (item: string) =>
		(await cache.get(item)) ?? (await cache.get(item)) ?? null;

	async function readIndex() {
		const parsed = indexSchema.safeParse(await read(key));
		return parsed.success ? parsed.data : null;
	}

	return {
		/** The stored value, or null when there is none. It isn't `complete` when a part of it is gone. */
		async load(): Promise<{
			age: Age;
			head: unknown;
			parts: Parts;
			complete: boolean;
		} | null> {
			const index = await readIndex();
			if (!index) return null;
			const found = await Promise.all(
				Object.entries(index.parts).map(async ([name, { hash }]) => {
					const item = partKey(name, hash);
					const value = held.get(item) ?? (await read(item));
					return { name, item, value };
				}),
			);
			const present = found.filter(({ value }) => value !== null);
			const complete = present.length === found.length;
			// The cache may drop a part early or lose a write. The index stays: this may only be a slow
			// request, and another instance may have just saved a newer one.
			if (!complete) {
				const lost = found.filter(({ value }) => value === null);
				await cache.set(
					lostKey,
					lost.map(({ item }) => item),
					{ ttl: TTL_SECONDS, tags: TAGS },
				);
			}
			held = new Map(present.map(({ item, value }) => [item, value]));
			return {
				age: index.age,
				head: index.head,
				parts: Object.fromEntries(
					present.map(({ name, value }) => [name, value]),
				),
				complete,
			};
		},

		/** Writes the parts that changed, then the index. Never throws. */
		async save(age: Age, head: unknown, parts: Parts): Promise<void> {
			try {
				const items = Object.entries(parts).map(([name, value]) => {
					const json = JSON.stringify(value);
					const hash = hashOf(json);
					return { name, value, json, hash, item: partKey(name, hash) };
				});
				// Kept whatever happens below: a key names its content, so these are right for any index.
				held = new Map(items.map(({ item, value }) => [item, value]));
				const stored = await readIndex().catch(() => null);
				if (stored && isNewer(stored.age, age)) return;
				const noted = lostSchema.safeParse(await cache.get(lostKey));
				const lost = new Set(noted.success ? noted.data : []);
				const now = Date.now();
				const options = { ttl: TTL_SECONDS, tags: TAGS };
				const index: z.infer<typeof indexSchema> = {
					age: [age[0], age[1]],
					head,
					parts: {},
				};
				const writes: { item: string; value: unknown; bytes: number }[] = [];
				for (const { name, value, json, hash, item } of items) {
					const known = stored?.parts[name];
					const reuse =
						known?.hash === hash &&
						now - known.writtenAt < REWRITE_MS &&
						!lost.has(item);
					if (!reuse) {
						const bytes = Buffer.byteLength(json);
						if (bytes > MAX_CACHE_BYTES) {
							console.error(`${item} is too large to cache: ${bytes} bytes`);
							return;
						}
						writes.push({ item, value, bytes });
					}
					index.parts[name] = {
						hash,
						writtenAt: reuse ? known.writtenAt : now,
					};
				}
				await Promise.all(
					writes.map(({ item, value }) => cache.set(item, value, options)),
				);
				// Another instance may have saved a newer read while these parts were written.
				const latest = await readIndex().catch(() => null);
				if (latest && isNewer(latest.age, age)) return;
				await cache.set(key, index, options);
				if (lost.size > 0) await cache.delete(lostKey);
				console.info(
					`${key} wrote ${writes.length} of ${items.length} parts, ${writes.reduce((sum, { bytes }) => sum + bytes, 0)} bytes`,
				);
			} catch (error) {
				console.error(`${key} not cached`, error);
			}
		},
	};
}
