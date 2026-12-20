import { createFileRoute, redirect } from "@tanstack/react-router";

/** The trader feed moved to the home page; old links and search results land there. */
export const Route = createFileRoute("/options-traders")({
	beforeLoad: () => {
		throw redirect({ to: "/", statusCode: 301 });
	},
});
