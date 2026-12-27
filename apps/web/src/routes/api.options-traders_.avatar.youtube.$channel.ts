import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute(
	"/api/options-traders_/avatar/youtube/$channel",
)({
	server: {
		handlers: {
			GET: async ({ params }) => {
				const { youtubeAvatarResponse } = await import(
					"@/server/options-traders-avatar.server"
				);
				return youtubeAvatarResponse(params.channel);
			},
		},
	},
});
