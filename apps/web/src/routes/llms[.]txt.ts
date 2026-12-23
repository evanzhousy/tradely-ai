import { createFileRoute } from "@tanstack/react-router";
import { llmsTxt } from "@/seo/pages";

export const Route = createFileRoute("/llms.txt")({
	server: {
		handlers: {
			GET: async () => {
				// As in the sitemap: the trader page is left out while the stored read lists no one.
				const { directoryIndexState } = await import(
					"@/server/options-traders-store.server"
				);
				const { toolListImpl } = await import("@/server/tools.server");
				const [{ listsTraders }, tools] = await Promise.all([
					directoryIndexState(),
					toolListImpl(),
				]);
				return new Response(
					llmsTxt(
						listsTraders === false ? ["/options-traders/traders"] : [],
						tools,
					),
					{ headers: { "Content-Type": "text/plain; charset=utf-8" } },
				);
			},
		},
	},
});
