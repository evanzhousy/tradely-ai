import { createFileRoute } from "@tanstack/react-router";
import { ToolsPage } from "@/features/tools/tools-page";
import { pageHead } from "@/seo/pages";
import { toolListStructuredData } from "@/seo/structured-data";
import { getTools } from "@/server/tools";

export const Route = createFileRoute("/tools/")({
	loader: () => getTools(),
	head: ({ loaderData, matches }) => ({
		...pageHead("/tools", matches),
		scripts: loaderData ? [toolListStructuredData(loaderData)] : [],
	}),
	component: function ToolsRoute() {
		return <ToolsPage tools={Route.useLoaderData()} />;
	},
});
