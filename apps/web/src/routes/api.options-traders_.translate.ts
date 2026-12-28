import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/options-traders_/translate")({
	server: {
		handlers: {
			// Called every hour by the schedule in vercel.json, which sends a POST.
			POST: async () => {
				const { translateResponse } = await import(
					"@/server/options-traders-store.server"
				);
				return translateResponse();
			},
		},
	},
});
