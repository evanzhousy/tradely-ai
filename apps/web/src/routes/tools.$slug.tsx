import { createFileRoute, notFound } from "@tanstack/react-router";
import { ToolPage } from "@/features/tools/tool-page";
import { pageHead, toolPageHead } from "@/seo/pages";
import { toolStructuredData } from "@/seo/structured-data";
import { getToolPage } from "@/server/tools";

export const Route = createFileRoute("/tools/$slug")({
	loader: async ({ params }) => {
		const page = await getToolPage({ data: { slug: params.slug } });
		if (!page) throw notFound();
		return page;
	},
	head: ({ loaderData, matches }) =>
		loaderData
			? {
					...toolPageHead(loaderData.tool),
					scripts: [toolStructuredData(loaderData.tool)],
				}
			: pageHead("/404", matches),
	component: function ToolRoute() {
		return <ToolPage {...Route.useLoaderData()} />;
	},
});
