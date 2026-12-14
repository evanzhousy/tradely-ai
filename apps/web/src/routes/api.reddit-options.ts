import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/reddit-options")({
	server: {
		handlers: {
			GET: async () => {
				const { feedResponse } = await import(
					"@/server/options-traders-store.server"
				);
				return feedResponse("reddit");
			},
		},
	},
});
