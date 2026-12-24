import "@tanstack/react-start/server-only";

import { env } from "@tradely/env/server";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { CONNECTOR_URL } from "@/content/connector";
import { MCP_PLANS, METERED_TOOLS } from "@/domain/mcp-plans";

/**
 * Sign-in for the connector. Neon Auth is the authorization server: assistants send people to
 * Tradely's own sign-in and approval pages, and then call `/mcp` with a token issued for it.
 * Anyone can connect, list tools, play lessons and see the daily preview; the other trader data
 * asks for an account.
 */

/** The address tokens are issued for, which must be the one people add to their assistant. */
export function connectorResource(): string {
	return env.VERCEL_ENV === "production"
		? CONNECTOR_URL
		: `${new URL(env.APP_URL).origin}/mcp`;
}

const issuer = () => env.NEON_AUTH_BASE_URL?.replace(/\/+$/, "") ?? null;

/** Without an auth server (local previews) the connector has no accounts and meters nothing. */
export const connectorAccountsEnabled = () => issuer() !== null;

export function protectedResourceResponse(): Response {
	const server = issuer();
	if (!server) return new Response(null, { status: 404 });
	return Response.json(
		{
			resource: connectorResource(),
			resource_name: "Tradely",
			authorization_servers: [server],
			bearer_methods_supported: ["header"],
			scopes_supported: ["openid", "offline_access"],
		},
		{
			headers: {
				"Access-Control-Allow-Origin": "*",
				"Cache-Control": "public, max-age=300",
			},
		},
	);
}

let keys: {
	issuer: string;
	set: ReturnType<typeof createRemoteJWKSet>;
} | null = null;

/**
 * The account a request's token belongs to, or null without a valid one. Every branch of the Neon
 * project signs with the same keys, so the issuer and audience are what tie a token to this site.
 */
export async function accountFromRequest(
	request: Request,
): Promise<string | null> {
	const server = issuer();
	const token = request.headers
		.get("authorization")
		?.match(/^Bearer\s+(\S+)$/i)?.[1];
	if (!server || !token) return null;
	if (keys?.issuer !== server)
		keys = {
			issuer: server,
			set: createRemoteJWKSet(new URL(`${server}/.well-known/jwks.json`)),
		};
	try {
		const { payload } = await jwtVerify(token, keys.set, {
			issuer: server,
			audience: connectorResource(),
			algorithms: ["EdDSA"],
		});
		return payload.sub ?? null;
	} catch {
		return null;
	}
}

export function callsMeteredTool(body: unknown): boolean {
	return (Array.isArray(body) ? body : [body]).some((message) => {
		if (!message || typeof message !== "object") return false;
		const { method, params } = message as {
			method?: unknown;
			params?: { name?: unknown };
		};
		return (
			method === "tools/call" &&
			typeof params?.name === "string" &&
			METERED_TOOLS.includes(params.name)
		);
	});
}

/** Assistants start sign-in only on an HTTP 401 that carries this header, never on a tool error. */
export function signInRequired(): Response {
	const metadata = new URL(
		"/.well-known/oauth-protected-resource/mcp",
		connectorResource(),
	);
	const description = `Sign in to Tradely to get ${MCP_PLANS.freeCredits} free credits, no card needed`;
	return Response.json(
		{ error: "invalid_token", error_description: description },
		{
			status: 401,
			headers: {
				"WWW-Authenticate": `Bearer error="invalid_token", error_description="${description}", resource_metadata="${metadata}", scope="openid"`,
				"Cache-Control": "no-store",
			},
		},
	);
}
