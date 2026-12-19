import { createServerFn } from "@tanstack/react-start";

import type { XPageData } from "@/features/options-traders/feed-model";
import type { TraderListData } from "@/features/options-traders/trader-list-model";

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
		] = await Promise.all([
			import("./options-traders-store.server"),
			import("@/features/options-traders/feed-model"),
			import("@/i18n/locale"),
		]);
		const data = await loadTradersPage();
		if (data.state !== "ready") return data;
		const { listedTraders, ...snapshot } = data.snapshot;
		const page = toXPage(snapshot);
		return {
			state: "ready",
			snapshot: page,
			listItems: firstScreenPosts(page, resolveLocale()),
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

export const getRedditPage = createServerFn({ method: "GET" }).handler(
	async () => {
		const { loadRedditPage } = await import("./options-traders-store.server");
		return loadRedditPage();
	},
);

export const getYouTubePage = createServerFn({ method: "GET" }).handler(
	async () => {
		const { loadYouTubePage } = await import("./options-traders-store.server");
		return loadYouTubePage();
	},
);
