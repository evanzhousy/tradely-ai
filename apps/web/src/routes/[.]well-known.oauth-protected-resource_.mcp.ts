import { createFileRoute } from "@tanstack/react-router";

/** Where an assistant learns how to sign in to the connector (RFC 9728). */
export const Route = createFileRoute(
	"/.well-known/oauth-protected-resource_/mcp",
)({
	server: {
		handlers: {
			GET: async () => {
				const { protectedResourceResponse } = await import(
					"@/server/mcp-auth.server"
				);
				return protectedResourceResponse();
			},
		},
	},
});
