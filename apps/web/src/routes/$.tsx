import { createFileRoute, notFound } from "@tanstack/react-router";
import { pageHead } from "@/seo/pages";

/** Every address no other route answers, so a missing page has its title in the first HTML. */
export const Route = createFileRoute("/$")({
	loader: () => {
		throw notFound();
	},
	head: ({ matches }) => pageHead("/404", matches),
});
