import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/options-traders_/collected")({
	server: {
		handlers: {
			// The last step of each collector: new posts are in Neon, so translate and show them now.
			POST: async () => {
				const { collectedResponse } = await import(
					"@/server/options-traders-store.server"
				);
				return collectedResponse();
			},
		},
	},
});
