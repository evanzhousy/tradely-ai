import { createFileRoute } from "@tanstack/react-router";
import { connectRedirect } from "@/domain/connect-request";

/** The auth server's consent page for assistants: set as `consent_page` in Neon Auth's OAuth provider. */
export const Route = createFileRoute("/connect/consent")({
	server: {
		handlers: { GET: ({ request }) => connectRedirect(request, "approve") },
	},
});
