import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/options-traders")({
	server: {
		handlers: {
			// `?trader=<handle>` answers one listed trader's posts, for the trader page.
			GET: async ({ request }) => {
				const { feedResponse, traderPostsResponse } = await import(
					"@/server/options-traders-store.server"
				);
				const trader = new URL(request.url).searchParams.get("trader");
				return trader === null
					? feedResponse("x")
					: traderPostsResponse(trader);
			},
		},
	},
});
