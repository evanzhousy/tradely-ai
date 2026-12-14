import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/options-traders_/avatar/x/$handle")({
	server: {
		handlers: {
			GET: async ({ params }) => {
				const { avatarResponse } = await import(
					"@/server/options-traders-avatar.server"
				);
				return avatarResponse(params.handle);
			},
		},
	},
});
