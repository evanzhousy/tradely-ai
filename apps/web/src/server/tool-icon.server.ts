import "@tanstack/react-start/server-only";

import { fetchImage } from "./options-traders-avatar.server";
import { allTools } from "./tools.server";

/** Google's icon service, asked for a site's own icon. It answers 404 when the site has none. */
const iconSource = (site: string) => {
	const url = new URL("https://t1.gstatic.com/faviconV2");
	url.search = new URLSearchParams({
		client: "SOCIAL",
		type: "FAVICON",
		fallback_opts: "TYPE,SIZE,URL",
		url: site,
		size: "128",
	}).toString();
	return url.href;
};

const respond = (body: BodyInit, type: string, cache: string) =>
	new Response(body, {
		headers: {
			"Content-Type": type,
			"Cache-Control": cache,
			"X-Content-Type-Options": "nosniff",
			"Content-Security-Policy":
				"default-src 'none'; style-src 'unsafe-inline'; sandbox",
		},
	});

/** The tool's first letter, so that a page never has to handle a missing icon. */
function letterIcon(name: string): string {
	const letter = /[A-Za-z0-9]/.exec(name)?.[0]?.toUpperCase() ?? "";
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><text x="32" y="33" dy="0.35em" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="40" font-weight="600" fill="#5e5a4f">${letter}</text></svg>`;
}

/**
 * A listed tool's icon, from this site: a reader's browser never asks Google or the tool for it, and
 * only listed addresses are looked up.
 */
export async function toolIconResponse(slug: string): Promise<Response> {
	const tool = (await allTools()).find((item) => item.slug === slug);
	if (!tool) return new Response(null, { status: 404 });
	const icon = await fetchImage(iconSource(new URL(tool.url).origin));
	return icon.kind === "image"
		? respond(
				icon.image,
				icon.type,
				"public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800",
			)
		: respond(
				letterIcon(tool.name),
				"image/svg+xml",
				// A timeout is asked again soon; a site without an icon, once a day.
				`public, max-age=300, s-maxage=${icon.kind === "missing" ? 86_400 : 300}`,
			);
}
