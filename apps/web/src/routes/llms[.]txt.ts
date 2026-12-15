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
				const { listsTraders } = await directoryIndexState();
				return new Response(
					llmsTxt(listsTraders === false ? ["/options-traders/traders"] : []),
					{ headers: { "Content-Type": "text/plain; charset=utf-8" } },
				);
			},
		},
	},
});
