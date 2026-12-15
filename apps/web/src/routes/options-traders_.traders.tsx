import { createFileRoute } from "@tanstack/react-router";

import { MIN_TRADER_POSTS } from "@/features/options-traders/trader-list-model";
import { TraderListPage } from "@/features/options-traders/trader-list-page";
import { pageHead, withNoindex } from "@/seo/pages";
import { traderListStructuredData } from "@/seo/structured-data";
import { getTraderListPage } from "@/server/options-traders";
import { keepUnavailableStatus } from "@/server/unavailable-status";

export const Route = createFileRoute("/options-traders_/traders")({
	// The server reads the store, so the traders and structured data are in the first HTML.
	server: { middleware: [keepUnavailableStatus] },
	loader: () => getTraderListPage(),
	head: ({ loaderData, matches }) => {
		const head = pageHead("/options-traders/traders", matches);
		// An unavailable or empty list is not a page to index.
		return loaderData?.state === "ready" &&
			loaderData.snapshot.traders.length > 0
			? {
					...head,
					scripts: [
						traderListStructuredData(loaderData.listItems, MIN_TRADER_POSTS),
					],
				}
			: withNoindex(head);
	},
	component: function TraderListRoute() {
		return <TraderListPage data={Route.useLoaderData()} />;
	},
});
