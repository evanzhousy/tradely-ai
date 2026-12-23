import { createFileRoute, notFound } from "@tanstack/react-router";
import { isToolCategory } from "@/domain/tools";
import { ToolsPage } from "@/features/tools/tools-page";
import { pageHead } from "@/seo/pages";
import { toolListStructuredData } from "@/seo/structured-data";
import { getTools } from "@/server/tools";

export const Route = createFileRoute("/tools/category/$category")({
	loader: async ({ params: { category } }) => {
		if (!isToolCategory(category)) throw notFound();
		return {
			category,
			tools: (await getTools()).filter((tool) => tool.category === category),
		};
	},
	head: ({ loaderData, matches }) =>
		loaderData
			? {
					...pageHead(`/tools/category/${loaderData.category}`, matches),
					scripts: [
						toolListStructuredData(loaderData.tools, loaderData.category),
					],
				}
			: pageHead("/404", matches),
	component: function ToolCategoryRoute() {
		const { tools, category } = Route.useLoaderData();
		return <ToolsPage key={category} tools={tools} category={category} />;
	},
});
