import { createFileRoute } from "@tanstack/react-router";

import { OptionsTradersPage } from "@/features/options-traders/options-traders-page";
import { pageHead, withNoindex } from "@/seo/pages";
import { optionsTradersStructuredData } from "@/seo/structured-data";
import { getTradersPage } from "@/server/options-traders";
import { keepUnavailableStatus } from "@/server/unavailable-status";

/** The X feed: what options traders are posting, newest first, and who wrote it. */
export const Route = createFileRoute("/options-traders_/x")({
	// The server reads the store, so the posts, traders and structured data are in the first HTML.
	server: { middleware: [keepUnavailableStatus] },
	loader: () => getTradersPage(),
	head: ({ loaderData, matches }) => {
		const head = pageHead("/options-traders/x", matches);
		return loaderData?.state === "ready"
			? {
					...head,
					scripts: [optionsTradersStructuredData(loaderData.listItems)],
				}
			: withNoindex(head);
	},
	component: function XFeedRoute() {
		return <OptionsTradersPage data={Route.useLoaderData()} />;
	},
});
