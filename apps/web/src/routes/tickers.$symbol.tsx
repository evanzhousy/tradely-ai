import { createFileRoute, redirect } from "@tanstack/react-router";

import { TickerPage } from "@/features/options-traders/ticker-page";
import { pageHead, withNoindex } from "@/seo/pages";
import { getTickerPage } from "@/server/tickers";
import { keepUnavailableStatus } from "@/server/unavailable-status";

/** Below this many posts a ticker page is thin, so it stays out of search. */
const MIN_INDEXED_POSTS = 3;

export const Route = createFileRoute("/tickers/$symbol")({
	server: { middleware: [keepUnavailableStatus] },
	beforeLoad: ({ params }) => {
		const symbol = params.symbol.replace(/^\$/u, "").toUpperCase();
		if (symbol !== params.symbol)
			throw redirect({
				to: "/tickers/$symbol",
				params: { symbol },
				statusCode: 301,
			});
	},
	loader: ({ params }) => getTickerPage({ data: { symbol: params.symbol } }),
	head: ({ loaderData, matches, params }) => {
		const head = pageHead(`/tickers/${params.symbol}`, matches);
		return loaderData?.state === "ready" &&
			loaderData.sentiment.posts >= MIN_INDEXED_POSTS
			? head
			: withNoindex(head);
	},
	component: function TickerRoute() {
		return <TickerPage data={Route.useLoaderData()} />;
	},
});
