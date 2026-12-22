/**
 * An assistant's sign-in request, carried between Tradely's pages. The auth server signs its query
 * string, so it has to come back exactly as it arrived; it travels encoded, because the router would
 * otherwise parse and rewrite it.
 */
export const encodeConnectRequest = (query: string) =>
	`q${btoa(query).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;

export function decodeConnectRequest(value: string): string | null {
	if (!value.startsWith("q")) return null;
	try {
		return atob(value.slice(1).replace(/-/g, "+").replace(/_/g, "/"));
	} catch {
		return null;
	}
}

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

const hostOf = (value: string | null) => {
	try {
		return value ? new URL(value).hostname : null;
	} catch {
		return null;
	}
};

/** What the approval page shows about who is asking. */
export function describeConnectRequest(query: string) {
	const params = new URLSearchParams(query);
	const clientId = params.get("client_id");
	const returnHost = hostOf(params.get("redirect_uri"));
	return {
		clientId,
		/** An assistant that identifies itself by address; the host is what can be trusted. */
		clientHost: clientId?.startsWith("https://") ? hostOf(clientId) : null,
		returnHost,
		/** The answer goes to a program on this computer, whose name nobody has checked. */
		returnsToThisComputer: returnHost !== null && LOOPBACK.has(returnHost),
	};
}

export type ConnectStep = "sign-in" | "approve";

/** Sends an auth-server request on to the page that answers it. */
export function connectRedirect(request: Request, step: ConnectStep): Response {
	const query = new URL(request.url).search.slice(1);
	return new Response(null, {
		status: 302,
		headers: {
			Location: query
				? `/connect/approve?step=${step}&request=${encodeConnectRequest(query)}`
				: "/connector",
			"Cache-Control": "private, no-store",
			"Referrer-Policy": "no-referrer",
		},
	});
}
