import { createFileRoute } from "@tanstack/react-router";
import {
	SubmitToolPage,
	type ToolCheckoutResult,
} from "@/features/tools/submit-page";
import { pageHead } from "@/seo/pages";

export const Route = createFileRoute("/tools/submit")({
	validateSearch: (
		search: Record<string, unknown>,
	): { checkout?: ToolCheckoutResult } =>
		search.checkout === "success" || search.checkout === "cancel"
			? { checkout: search.checkout }
			: {},
	head: ({ matches }) => pageHead("/tools/submit", matches),
	component: function SubmitToolRoute() {
		return <SubmitToolPage checkout={Route.useSearch().checkout} />;
	},
});
