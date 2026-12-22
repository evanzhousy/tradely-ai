import { createFileRoute } from "@tanstack/react-router";
import { connectRedirect } from "@/domain/connect-request";

/** The auth server's login page for assistants: set as `login_page` in Neon Auth's OAuth provider. */
export const Route = createFileRoute("/connect/authorize")({
	server: {
		handlers: { GET: ({ request }) => connectRedirect(request, "sign-in") },
	},
});
