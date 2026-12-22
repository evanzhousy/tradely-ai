import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import {
	Alert,
	AlertDescription,
	AlertTitle,
} from "@tradely/ui/components/alert";
import { Button } from "@tradely/ui/components/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@tradely/ui/components/card";
import { Spinner } from "@tradely/ui/components/spinner";
import { useEffect, useRef, useState } from "react";
import { authIsConfigured, useAuth } from "@/auth/client";
import { AppLink } from "@/components/app-link";
import { SignInLink } from "@/components/sign-in-link";
import {
	type ConnectStep,
	decodeConnectRequest,
	describeConnectRequest,
} from "@/domain/connect-request";
import { MCP_PLANS } from "@/domain/mcp-plans";
import { useI18n } from "@/i18n/provider";
import { pageHead } from "@/seo/pages";

export const Route = createFileRoute("/connect/approve")({
	validateSearch: (
		search: Record<string, unknown>,
	): { step: ConnectStep; request: string } => ({
		step: search.step === "approve" ? "approve" : "sign-in",
		request: typeof search.request === "string" ? search.request : "",
	}),
	/** Another site must not be able to frame the Allow button. */
	headers: () => ({
		"X-Frame-Options": "DENY",
		"Content-Security-Policy": "frame-ancestors 'none'",
		"Referrer-Policy": "no-referrer",
	}),
	head: ({ matches }) => pageHead("/connect/approve", matches),
	component: ConnectPage,
});

/** Answers the auth server through Tradely's own proxy, then goes where it says. */
async function answer(path: string, body: Record<string, unknown>) {
	const response = await fetch(`/api/auth/oauth2/${path}`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});
	const result = (await response.json().catch(() => null)) as {
		url?: unknown;
	} | null;
	if (!response.ok || typeof result?.url !== "string")
		throw new Error("The sign-in request was not accepted");
	window.location.assign(result.url);
}

function useClientName(clientId: string | null, enabled: boolean) {
	return useQuery({
		queryKey: ["connect-client", clientId],
		enabled: enabled && Boolean(clientId),
		retry: false,
		queryFn: async () => {
			const response = await fetch(
				`/api/auth/oauth2/public-client?client_id=${encodeURIComponent(clientId ?? "")}`,
			);
			if (!response.ok) return null;
			const client = (await response.json()) as { client_name?: unknown };
			return typeof client.client_name === "string" ? client.client_name : null;
		},
	});
}

function ConnectPage() {
	const { t } = useI18n();
	const { step, request } = Route.useSearch();
	const query = decodeConnectRequest(request);
	return (
		<main className="page-shell items-center">
			<div className="w-full max-w-lg">
				{query && authIsConfigured ? (
					<ConnectCard query={query} step={step} />
				) : (
					<Alert>
						<AlertTitle>
							<h1>{t("connect.invalidTitle")}</h1>
						</AlertTitle>
						<AlertDescription>
							<p>{t("connect.invalid")}</p>
							<AppLink to="/connector">{t("connect.setup")}</AppLink>
						</AlertDescription>
					</Alert>
				)}
			</div>
		</main>
	);
}

function ConnectCard({ query, step }: { query: string; step: ConnectStep }) {
	const { t } = useI18n();
	const { isLoaded, isSignedIn, email } = useAuth();
	const client = describeConnectRequest(query);
	const name = useClientName(client.clientId, isSignedIn);
	const [pending, setPending] = useState<"approve" | "deny" | null>(null);
	const [failed, setFailed] = useState(false);
	const continued = useRef(false);

	useEffect(() => {
		if (step !== "sign-in" || !isSignedIn || continued.current) return;
		continued.current = true;
		answer("continue", { selected: true, oauth_query: query }).catch(() =>
			setFailed(true),
		);
	}, [step, isSignedIn, query]);

	const decide = (accept: boolean) => {
		setPending(accept ? "approve" : "deny");
		setFailed(false);
		answer("consent", { accept, oauth_query: query }).catch(() => {
			setFailed(true);
			setPending(null);
		});
	};

	const app = name.data ?? client.clientHost ?? t("connect.anApp");
	const waiting = !isLoaded || (step === "sign-in" && isSignedIn && !failed);
	return (
		<Card>
			<CardHeader>
				<CardTitle className="text-2xl">
					<h1>
						{isSignedIn && step === "approve"
							? t("connect.approveTitle", { app })
							: t("connect.signInTitle")}
					</h1>
				</CardTitle>
				<CardDescription className="leading-7">
					{isSignedIn && step === "approve"
						? t("connect.approveDescription")
						: t("connect.signInDescription", {
								credits: MCP_PLANS.freeCredits,
							})}
				</CardDescription>
			</CardHeader>
			<CardContent className="flex flex-col gap-5">
				{waiting ? (
					<p role="status" className="flex items-center gap-2">
						<Spinner size="sm" aria-hidden="true" />
						{t("auth.loading")}
					</p>
				) : !isSignedIn ? (
					<SignInLink>{t("connect.signIn")}</SignInLink>
				) : step === "approve" ? (
					<>
						<dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
							<dt className="text-muted-foreground">{t("connect.account")}</dt>
							<dd className="break-all">{email}</dd>
							{client.clientHost ? (
								<>
									<dt className="text-muted-foreground">{t("connect.app")}</dt>
									<dd className="break-all">{client.clientHost}</dd>
								</>
							) : null}
							<dt className="text-muted-foreground">
								{t("connect.returnsTo")}
							</dt>
							<dd className="break-all">
								{client.returnHost ?? t("connect.unknown")}
							</dd>
						</dl>
						{client.returnsToThisComputer ? (
							<Alert>
								<AlertDescription>{t("connect.loopback")}</AlertDescription>
							</Alert>
						) : null}
						<div className="flex flex-wrap gap-3">
							<Button
								size="lg"
								disabled={pending !== null}
								aria-busy={pending === "approve"}
								onClick={() => decide(true)}
							>
								{t("connect.allow")}
							</Button>
							<Button
								size="lg"
								variant="outline"
								disabled={pending !== null}
								onClick={() => decide(false)}
							>
								{t("connect.deny")}
							</Button>
						</div>
					</>
				) : null}
				{failed ? (
					<Alert variant="destructive">
						<AlertDescription>{t("connect.failed")}</AlertDescription>
					</Alert>
				) : null}
			</CardContent>
		</Card>
	);
}
