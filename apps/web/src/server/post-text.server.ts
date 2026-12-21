import "@tanstack/react-start/server-only";
import { createDb, tradelyPost } from "@tradely/db";
import { env } from "@tradely/env/server";
import { and, eq } from "drizzle-orm";
import { fetchTweet, type Tweet } from "react-tweet/api";

import { fullText } from "@/features/options-traders/feed-model";
import { loadStore } from "./options-traders-store.server";

/**
 * The whole text of one visible X post, for a card a reader opens. The store's read holds the
 * latest posts in full; an older one is read from Tradely Posts in Neon. Null when neither has it.
 */
export async function postTextImpl(id: string): Promise<string | null> {
	const state = await loadStore({ wait: false });
	if (state.kind === "ready") {
		const saved = state.data.x.posts.find((post) => post.id === id);
		if (saved) return fullText(saved.text);
	}
	if (!env.DATABASE_URL || (env.TRADELY_POSTS_STORE ?? "neon") !== "neon")
		return null;
	const [row] = await createDb()
		.select({ text: tradelyPost.text })
		.from(tradelyPost)
		.where(
			and(
				eq(tradelyPost.postId, `x:${id}`),
				eq(tradelyPost.source, "X"),
				eq(tradelyPost.hidden, false),
			),
		)
		.limit(1);
	return row?.text ? fullText(row.text) : null;
}

/** X's own data for one post, for its embed card; null when X doesn't answer or the post is gone. */
export async function postEmbedImpl(id: string): Promise<Tweet | null> {
	const state = await loadStore({ wait: false });
	const stored = state.kind === "ready" ? state.data.x.embeds?.[id] : undefined;
	if (stored) return stored;
	try {
		const result = await fetchTweet(id, { signal: AbortSignal.timeout(4000) });
		return result.data?.id_str === id ? result.data : null;
	} catch {
		return null;
	}
}
