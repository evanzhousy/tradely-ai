import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/tools/icon/$slug")({
	server: {
		handlers: {
			GET: async ({ params }) => {
				const { toolIconResponse } = await import("@/server/tool-icon.server");
				return toolIconResponse(params.slug);
			},
		},
	},
});
