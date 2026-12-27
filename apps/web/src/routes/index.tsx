import { createFileRoute } from "@tanstack/react-router";

import { HomePage } from "@/features/options-traders/home-page";
import { pageHead, withNoindex } from "@/seo/pages";
import {
	homeStructuredData,
	organizationStructuredData,
} from "@/seo/structured-data";
import { getHomePage } from "@/server/options-traders";
import { keepUnavailableStatus } from "@/server/unavailable-status";

/** The home page is its traders: who posts most on X, YouTube and Reddit, and about which tickers. */
export const Route = createFileRoute("/")({
	// The server reads the store, so the traders, tickers, posts and structured data are in the first HTML.
	server: { middleware: [keepUnavailableStatus] },
	loader: () => getHomePage(),
	head: ({ loaderData, matches }) => {
		const head = pageHead("/", matches);
		return loaderData?.state === "ready"
			? {
					...head,
					scripts: [
						organizationStructuredData(),
						homeStructuredData(loaderData.listItems),
					],
				}
			: { ...withNoindex(head), scripts: [organizationStructuredData()] };
	},
	component: function HomeRoute() {
		return <HomePage data={Route.useLoaderData()} />;
	},
});
