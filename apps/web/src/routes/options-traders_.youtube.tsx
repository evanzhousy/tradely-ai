import { createFileRoute } from "@tanstack/react-router";

import { YouTubeOptionsPage } from "@/features/options-traders/youtube-options-page";
import { pageHead, withNoindex } from "@/seo/pages";
import { getYouTubePage } from "@/server/options-traders";
import { keepUnavailableStatus } from "@/server/unavailable-status";

export const Route = createFileRoute("/options-traders_/youtube")({
	server: { middleware: [keepUnavailableStatus] },
	loader: () => getYouTubePage(),
	head: ({ loaderData, matches }) => {
		const head = pageHead("/options-traders/youtube", matches);
		return loaderData?.state === "ready" ? head : withNoindex(head);
	},
	component: function YouTubeOptionsRoute() {
		return <YouTubeOptionsPage data={Route.useLoaderData()} />;
	},
});
