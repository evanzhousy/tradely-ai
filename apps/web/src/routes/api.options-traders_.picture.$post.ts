import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/options-traders_/picture/$post")({
	server: {
		handlers: {
			GET: async ({ params }) => {
				const { postPictureResponse } = await import(
					"@/server/options-traders-avatar.server"
				);
				return postPictureResponse(params.post);
			},
		},
	},
});
