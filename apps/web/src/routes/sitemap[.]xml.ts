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
				const { sitemapTickers } = await import("@/server/tickers.server");
				const { toolListImpl } = await import("@/server/tools.server");
				const [{ updated, listsTraders }, tickers, tools] = await Promise.all([
					directoryIndexState(),
					sitemapTickers(),
					toolListImpl(),
				]);
				return new Response(
					sitemapXml(
						updated
							? {
									"/": updated,
									"/options-traders/x": updated,
									"/options-traders/traders": updated,
								}
							: {},
						listsTraders === false ? ["/options-traders/traders"] : [],
						[
							...tickers.map((ticker) => ({
								path: `/tickers/${ticker}`,
								updated: updated ?? undefined,
							})),
							...tools.map((tool) => ({
								path: `/tools/${tool.slug}`,
								updated: tool.checked,
							})),
						],
					),
					{ headers: { "Content-Type": "application/xml; charset=utf-8" } },
				);
			},
		},
	},
});
