import "@tanstack/react-start/server-only";
import type { Translation } from "@/features/options-traders/translation";
import { resolveLocale } from "@/i18n/locale";
import { answerUnavailable, loadStore } from "./options-traders-store.server";
import { translationsFor } from "./post-translations.server";
import {
	allPosts,
	coverage,
	excerpt,
	filterPosts,
	normalTicker,
	type ToolPost,
	tickerSentiment,
	topTickers,
} from "./trader-data.server";

/** A ticker page lists at most this many posts, newest first. */
const MAX_POSTS = 60;
/** A ticker with fewer posts than this in the window isn't indexed or listed in the sitemap. */
export const MIN_TICKER_POSTS = 3;

export type TickerPageData =
	| {
			state: "ready";
			symbol: string;
			coverage: { from: string; to: string; readAt: string };
			sentiment: Omit<ReturnType<typeof tickerSentiment>, "top">;
			posts: (ToolPost & { translation?: Translation })[];
			related: { ticker: string; posts: number }[];
	  }
	| { state: "unavailable"; symbol: string };

export async function tickerPageImpl(raw: string): Promise<TickerPageData> {
	const symbol = normalTicker(raw);
	const state = await loadStore({ wait: true });
	if (state.kind !== "ready") {
		answerUnavailable();
		return { state: "unavailable", symbol };
	}
	const posts = allPosts(state.data);
	const { top: _top, ...sentiment } = tickerSentiment(posts, symbol);
	const mentioning = filterPosts(posts, { ticker: symbol });
	const translate = await translationsFor(resolveLocale());
	return {
		state: "ready",
		symbol,
		coverage: coverage(state.data),
		sentiment,
		posts: mentioning.slice(0, MAX_POSTS).map((post) => {
			const translation = translate(post.source, post);
			return translation
				? {
						...post,
						translation: { ...translation, text: excerpt(translation.text) },
					}
				: post;
		}),
		// Tickers named in the same posts, for links to their pages.
		related: topTickers(mentioning, 9)
			.filter((item) => item.ticker !== symbol)
			.slice(0, 8),
	};
}

/** Ticker pages worth listing in the sitemap, from the stored read; never starts a read. */
export async function sitemapTickers(): Promise<string[]> {
	const state = await loadStore({ wait: false });
	if (state.kind !== "ready") return [];
	return topTickers(allPosts(state.data), 500)
		.filter((item) => item.posts >= MIN_TICKER_POSTS)
		.filter((item) => /^[A-Z0-9.]{1,10}$/.test(item.ticker))
		.map((item) => item.ticker);
}

/** Every ticker the stored read has posts for, most posted first, for the header's symbol search. */
export async function tickerIndexImpl(): Promise<
	{ ticker: string; posts: number }[]
> {
	const state = await loadStore({ wait: false });
	if (state.kind !== "ready") return [];
	return topTickers(allPosts(state.data), 1000).filter((item) =>
		/^[A-Z0-9.]{1,10}$/.test(item.ticker),
	);
}
