import { createFileRoute } from "@tanstack/react-router";

import { RedditOptionsPage } from "@/features/options-traders/reddit-options-page";
import { pageHead, withNoindex } from "@/seo/pages";
import { getRedditPage } from "@/server/options-traders";
import { keepUnavailableStatus } from "@/server/unavailable-status";

export const Route = createFileRoute("/options-traders_/reddit")({
	server: { middleware: [keepUnavailableStatus] },
	loader: () => getRedditPage(),
	head: ({ loaderData, matches }) => {
		const head = pageHead("/options-traders/reddit", matches);
		return loaderData?.state === "ready" ? head : withNoindex(head);
	},
	component: function RedditOptionsRoute() {
		return <RedditOptionsPage data={Route.useLoaderData()} />;
	},
});
