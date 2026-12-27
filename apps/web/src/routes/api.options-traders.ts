import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/options-traders")({
	server: {
		handlers: {
			// `?trader=<handle>` answers one listed trader's posts, for the trader page. `lang` picks the
			// translations: this answer is cached for everyone, so it can't follow a cookie.
			GET: async ({ request }) => {
				const { feedResponse, traderPostsResponse } = await import(
					"@/server/options-traders-store.server"
				);
				const { searchParams } = new URL(request.url);
				const trader = searchParams.get("trader");
				return trader === null
					? feedResponse("x")
					: traderPostsResponse(
							trader,
							searchParams.get("lang") === "zh" ? "zh" : "en",
						);
			},
		},
	},
});
