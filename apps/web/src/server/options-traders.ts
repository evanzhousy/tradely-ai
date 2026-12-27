import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import {
	type OlderPostsPage,
	TRADE_KINDS,
	type XPageData,
} from "@/features/options-traders/feed-model";
import {
	HOME_SOURCES,
	type HomePageData,
	type HomeSelection,
} from "@/features/options-traders/home-model";
import type { TraderListData } from "@/features/options-traders/trader-list-model";
import { TRANSLATION_LOCALES } from "@/features/options-traders/translation";

/**
 * Each options-traders page reads the store on the server, for its first HTML and for later visits.
 * The X page gets only what it shows: the store's snapshot reduced to the posts and their authors,
 * and the structured data's list of the posts it shows first in the reader's language.
 */
export const getTradersPage = createServerFn({ method: "GET" }).handler(
	async (): Promise<XPageData> => {
		const [
			{ loadTradersPage },
			{ firstScreenPosts, toXPage },
			{ resolveLocale },
			{ translationsFor, withTranslation },
		] = await Promise.all([
			import("./options-traders-store.server"),
			import("@/features/options-traders/feed-model"),
			import("@/i18n/locale"),
			import("./post-translations.server"),
		]);
		const data = await loadTradersPage();
		if (data.state !== "ready") return data;
		const { listedTraders, ...snapshot } = data.snapshot;
		const locale = resolveLocale();
		const translate = await translationsFor(locale);
		const original = toXPage(snapshot);
		const page = {
			...original,
			posts: original.posts.map((post) =>
				withTranslation("x", post, translate),
			),
		};
		return {
			state: "ready",
			snapshot: page,
			listItems: firstScreenPosts(page, locale),
			listedTraders,
		};
	},
);

/** The trader page gets the listed traders' summaries only; a trader's posts load when opened. */
export const getTraderListPage = createServerFn({ method: "GET" }).handler(
	async (): Promise<TraderListData> => {
		const [{ loadTraderListPage }, { firstScreenListed, toTraderList }] =
			await Promise.all([
				import("./options-traders-store.server"),
				import("@/features/options-traders/trader-list-model"),
			]);
		const data = await loadTraderListPage();
		if (data.state !== "ready") return data;
		const { traderPosts, ...snapshot } = data.snapshot;
		const list = toTraderList(snapshot, traderPosts);
		return {
			state: "ready",
			snapshot: list,
			listItems: firstScreenListed(list),
		};
	},
);

/** The home page: who is posting on X, YouTube and Reddit, the tickers they name, and their latest posts. */
export const getHomePage = createServerFn({ method: "GET" }).handler(
	async (): Promise<HomePageData> => {
		const [{ loadHomePage }, { firstScreenVoices }] = await Promise.all([
			import("./options-traders-store.server"),
			import("@/features/options-traders/home-model"),
		]);
		const data = await loadHomePage();
		if (data.state !== "ready") return data;
		return { ...data, listItems: firstScreenVoices(data.snapshot) };
	},
);

/** The home page's posts for a source and, when one is picked, a trader or a ticker. */
export const getHomeSelection = createServerFn({ method: "GET" })
	.validator(
		z.object({
			scope: z.enum(["all", ...HOME_SOURCES]),
			pick: z
				.discriminatedUnion("kind", [
					z.object({
						kind: z.literal("person"),
						key: z.string().min(1).max(120),
					}),
					z.object({
						kind: z.literal("ticker"),
						symbol: z.string().min(1).max(30),
					}),
				])
				.nullable(),
		}),
	)
	.handler(async ({ data }): Promise<HomeSelection> => {
		const { loadHomeSelection } = await import(
			"./options-traders-store.server"
		);
		return loadHomeSelection(data.scope, data.pick);
	});

export const getRedditPage = createServerFn({ method: "GET" }).handler(
	async () => {
		const { loadRedditPage } = await import("./options-traders-store.server");
		return loadRedditPage();
	},
);

/** The home feed's older posts, a page at a time, for "Show older posts" and the scroll after it. */
export const getOlderPosts = createServerFn({ method: "GET" })
	.validator(
		z.object({
			before: z.object({
				postedAt: z.iso.datetime({ offset: true }),
				id: z.string().regex(/^\d{15,25}$/),
			}),
			topic: z.enum(["fundamentals", "technicals", "options_flow"]).nullable(),
			ticker: z.string().min(1).max(30).nullable(),
			kind: z.enum(TRADE_KINDS).nullable(),
			languages: z
				.array(z.string().regex(/^(?:[a-z]{2,3}|other)$/))
				.max(20)
				.nullable(),
			locale: z.enum(TRANSLATION_LOCALES),
			orTranslated: z.boolean(),
		}),
	)
	.handler(async ({ data }): Promise<OlderPostsPage> => {
		const { olderPosts } = await import("./older-posts.server");
		return olderPosts(data);
	});

/** One X post's whole text, for a card a reader opens; the card shows the opening until it arrives. */
export const getPostText = createServerFn({ method: "GET" })
	.validator(z.object({ id: z.string().regex(/^\d{15,25}$/) }))
	.handler(async ({ data }) => {
		const { postTextImpl } = await import("./post-text.server");
		return postTextImpl(data.id);
	});

/** One X post's whole translation, for a card a reader opens on its translation. */
export const getPostTranslation = createServerFn({ method: "GET" })
	.validator(
		z.object({
			id: z.string().regex(/^\d{15,25}$/),
			locale: z.enum(TRANSLATION_LOCALES),
		}),
	)
	.handler(async ({ data }) => {
		const { postTranslationImpl } = await import("./post-translations.server");
		return postTranslationImpl(data.id, data.locale);
	});

export const getYouTubePage = createServerFn({ method: "GET" }).handler(
	async () => {
		const { loadYouTubePage } = await import("./options-traders-store.server");
		return loadYouTubePage();
	},
);
