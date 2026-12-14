import { createServerFn } from "@tanstack/react-start";

import type { XPageData } from "@/features/options-traders/feed-model";
import type { TraderListData } from "@/features/options-traders/trader-list-model";

/**
 * Each options-traders page reads the store on the server, for its first HTML and for later visits.
 * The X page gets only what it shows: the store's snapshot reduced to the feed, the traders and the
 * embeds, and the structured data's list of the traders its rail shows first in the reader's language.
 */
export const getTradersPage = createServerFn({ method: "GET" }).handler(
	async (): Promise<XPageData> => {
		const [
			{ loadTradersPage },
			{ firstScreenTraders, toXPage },
			{ listedCount },
			{ resolveLocale },
		] = await Promise.all([
			import("./options-traders-store.server"),
			import("@/features/options-traders/feed-model"),
			import("@/features/options-traders/trader-list-model"),
			import("@/i18n/locale"),
		]);
		const data = await loadTradersPage();
		if (data.state !== "ready") return data;
		const page = toXPage(data.snapshot);
		return {
			state: "ready",
			snapshot: page,
			listItems: firstScreenTraders(page, resolveLocale()),
			listedTraders: listedCount(data.snapshot),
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
