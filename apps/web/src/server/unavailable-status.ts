import { createMiddleware } from "@tanstack/react-start";
import {
	getResponseHeaders,
	getResponseStatus,
} from "@tanstack/react-start/server";

/**
 * The router answers a rendered page with 200 whatever a loader set, so a page that had nothing to
 * show (its loader set 503) gets that status back here: a search engine keeps its last copy and retries.
 * The server merges the headers a loader set (Retry-After, Vary) only into a 2xx answer, so they are
 * copied here; cookies are left to the server, which adds them to every answer.
 */
export const keepUnavailableStatus = createMiddleware().server(
	async ({ next }) => {
		const result = await next();
		if (getResponseStatus() !== 503 || result.response.status === 503) {
			return result;
		}
		const headers = new Headers(result.response.headers);
		for (const [name, value] of getResponseHeaders()) {
			if (name !== "set-cookie") headers.set(name, value);
		}
		return {
			...result,
			response: new Response(result.response.body, {
				status: 503,
				statusText: "Service Unavailable",
				headers,
			}),
		};
	},
);
