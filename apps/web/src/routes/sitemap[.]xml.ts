import { createFileRoute } from "@tanstack/react-router";
import { sitemapXml } from "@/seo/pages";

export const Route = createFileRoute("/sitemap.xml")({
	server: {
		handlers: {
			GET: async () => {
				// Loaded here, on the server only: the directory's date is the last time Tradely Posts
				// changed, from the stored read; with nothing stored the page keeps its own date.
				const { directoryUpdated } = await import(
					"@/server/options-traders-store.server"
				);
				const updated = await directoryUpdated();
				return new Response(
					sitemapXml(updated ? { "/options-traders": updated } : {}),
					{ headers: { "Content-Type": "application/xml; charset=utf-8" } },
				);
			},
		},
	},
});
