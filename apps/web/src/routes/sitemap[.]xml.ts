import { createFileRoute } from "@tanstack/react-router";
import { sitemapXml } from "@/seo/pages";

export const Route = createFileRoute("/sitemap.xml")({
	server: {
		handlers: {
			GET: async () => {
				// Loaded here, on the server only: the directory's date is the last time Tradely Posts
				// changed, from the stored read; with nothing stored the page keeps its own date. The
				// trader page is counted from the same posts, so it shares that date, and it is left
				// out while the stored read lists no one (the page is noindex then).
				const { directoryIndexState } = await import(
					"@/server/options-traders-store.server"
				);
				const { updated, listsTraders } = await directoryIndexState();
				return new Response(
					sitemapXml(
						updated
							? {
									"/options-traders": updated,
									"/options-traders/traders": updated,
								}
							: {},
						listsTraders === false ? ["/options-traders/traders"] : [],
					),
					{ headers: { "Content-Type": "application/xml; charset=utf-8" } },
				);
			},
		},
	},
});
