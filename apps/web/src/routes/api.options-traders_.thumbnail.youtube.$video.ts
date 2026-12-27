import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute(
	"/api/options-traders_/thumbnail/youtube/$video",
)({
	server: {
		handlers: {
			GET: async ({ params }) => {
				const { youtubeThumbnailResponse } = await import(
					"@/server/options-traders-avatar.server"
				);
				return youtubeThumbnailResponse(params.video);
			},
		},
	},
});
