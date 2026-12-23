import { createFileRoute } from "@tanstack/react-router";
import { ReviewToolsPage } from "@/features/tools/review-page";
import { pageHead } from "@/seo/pages";

export const Route = createFileRoute("/tools/review")({
	head: ({ matches }) => pageHead("/tools/review", matches),
	component: ReviewToolsPage,
});
