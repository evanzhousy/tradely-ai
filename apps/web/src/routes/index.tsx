import { createFileRoute } from "@tanstack/react-router";

import { OptionsTradersPage } from "@/features/options-traders/options-traders-page";
import { pageHead, withNoindex } from "@/seo/pages";
import {
	optionsTradersStructuredData,
	organizationStructuredData,
} from "@/seo/structured-data";
import { getTradersPage } from "@/server/options-traders";
import { keepUnavailableStatus } from "@/server/unavailable-status";

/** The home page is the trader feed: what options traders are posting, and who wrote it. */
export const Route = createFileRoute("/")({
	// The server reads the store, so the posts, traders and structured data are in the first HTML.
	server: { middleware: [keepUnavailableStatus] },
	loader: () => getTradersPage(),
	head: ({ loaderData, matches }) => {
		const head = pageHead("/", matches);
		return loaderData?.state === "ready"
			? {
					...head,
					scripts: [
						organizationStructuredData(),
						optionsTradersStructuredData(loaderData.listItems),
					],
				}
			: { ...withNoindex(head), scripts: [organizationStructuredData()] };
	},
	component: function HomeRoute() {
		return <OptionsTradersPage data={Route.useLoaderData()} />;
	},
});
