import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
	Alert,
	AlertDescription,
	AlertTitle,
} from "@tradely/ui/components/alert";
import { Button, buttonVariants } from "@tradely/ui/components/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@tradely/ui/components/card";
import { Progress } from "@tradely/ui/components/progress";
import {
	ToggleGroup,
	ToggleGroupItem,
} from "@tradely/ui/components/toggle-group";
import { CheckIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useAnalytics } from "@/analytics/context";
import {
	type BillingActionFailureReason,
	billingActionFailureReason,
} from "@/analytics/events";
import { authIsConfigured, useAuth } from "@/auth/client";
import { AppLink } from "@/components/app-link";
import { SignInLink } from "@/components/sign-in-link";
import { getPricingPage } from "@/content/pricing";
import {
	type BillingInterval,
	type CreditBalance,
	dollars,
	MCP_PLANS,
} from "@/domain/mcp-plans";
import type { PricingCheckoutResult } from "@/domain/pricing-search";
import type { MessageKey } from "@/i18n/messages";
import { useI18n } from "@/i18n/provider";
import { openCustomerPortal } from "@/server/billing";
import { beginProCheckout, getPlan } from "@/server/mcp-plan";

/** Stripe can take a few seconds to mark a new subscription as paid. */
const CONFIRM_EVERY_MS = 3_000;
const CONFIRM_TRIES = 6;

const failureMessage: Record<BillingActionFailureReason, MessageKey> = {
	sign_in_required: "pricing.signInForPro",
	already_active: "pricing.proActive",
	no_customer: "pricing.billingNoCustomer",
	not_found: "pricing.billingUnavailable",
	unavailable: "pricing.checkoutFailed",
};

function Features({ items }: { items: string[] }) {
	return (
		<ul className="flex flex-col gap-3 text-base">
			{items.map((item) => (
				<li key={item} className="flex items-start gap-2.5">
					<CheckIcon
						aria-hidden="true"
						className="mt-1 size-4 shrink-0 text-muted-foreground"
					/>
					{item}
				</li>
			))}
		</ul>
	);
}

function Credits({ balance }: { balance: CreditBalance }) {
	const { locale, t } = useI18n();
	const pro = balance.plan === "pro";
	const total = pro ? balance.proAllowance : balance.freeGranted;
	const left = pro
		? Math.max(0, balance.proAllowance - balance.proUsed)
		: balance.freeRemaining;
	const number = (value: number) =>
		value.toLocaleString(locale === "zh" ? "zh-CN" : "en-US");
	return (
		<section
			aria-labelledby="your-credits"
			className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-6"
		>
			<h2 id="your-credits" className="font-semibold text-lg">
				{t(pro ? "pricing.yourProCredits" : "pricing.yourFreeCredits")}
			</h2>
			<p className="tabular-nums">
				{t("pricing.creditsLeft", { left: number(left), total: number(total) })}
			</p>
			<Progress
				aria-label={t("pricing.creditsLeft", {
					left: number(left),
					total: number(total),
				})}
				value={(left / total) * 100}
			/>
			{pro && balance.resetsAt ? (
				<p className="text-muted-foreground text-sm">
					{t("pricing.creditsReset", {
						date: new Date(balance.resetsAt).toLocaleDateString(
							locale === "zh" ? "zh-CN" : "en-US",
							{ month: "long", day: "numeric", timeZone: "UTC" },
						),
					})}
				</p>
			) : null}
		</section>
	);
}

export function PricingPlans({
	checkout,
}: {
	checkout: PricingCheckoutResult | undefined;
}) {
	const { locale, t } = useI18n();
	const { capture, captureException } = useAnalytics();
	const { userId } = useAuth();
	const page = getPricingPage(locale);
	const [interval, setInterval] = useState<BillingInterval>("month");
	const [pending, setPending] = useState<"checkout" | "portal" | null>(null);
	const [failure, setFailure] = useState<BillingActionFailureReason | null>(
		null,
	);
	const load = useServerFn(getPlan);
	const begin = useServerFn(beginProCheckout);
	const portal = useServerFn(openCustomerPortal);
	const returned = checkout === "pro-success";
	const plan = useQuery({
		queryKey: ["mcp-plan", userId],
		queryFn: () => load({ data: { recheck: returned } }),
		retry: 1,
		refetchInterval: (query) =>
			returned &&
			query.state.data?.balance?.plan === "free" &&
			query.state.dataUpdateCount < CONFIRM_TRIES
				? CONFIRM_EVERY_MS
				: false,
	});
	const balance = plan.data?.balance ?? null;
	const isPro = balance?.plan === "pro";
	const price = MCP_PLANS.prices[interval];

	const leaveFor = async (
		kind: "checkout" | "portal",
		start: () => Promise<{ url: string }>,
	) => {
		const action = kind === "checkout" ? "pro_checkout" : "portal";
		setPending(kind);
		setFailure(null);
		capture("billing_action_started", { action });
		try {
			const { url } = await start();
			capture("billing_action_redirected", { action });
			window.location.assign(url);
		} catch (error) {
			const reason = billingActionFailureReason(error);
			capture("billing_action_failed", { action, reason });
			if (reason === "unavailable")
				captureException(error, { source: "billing_action", action });
			setFailure(reason);
			setPending(null);
		}
	};

	let proAction: ReactNode;
	if (!authIsConfigured)
		proAction = (
			<p className="text-muted-foreground">{t("access.authUnavailable")}</p>
		);
	else if (isPro)
		proAction = (
			<Button
				size="lg"
				variant="outline"
				className="w-full"
				disabled={pending !== null}
				onClick={() => void leaveFor("portal", () => portal())}
			>
				{t("pricing.manageBilling")}
			</Button>
		);
	else if (!userId)
		proAction = (
			<SignInLink
				onClick={() => capture("auth_sign_in_opened", { surface: "pricing" })}
			>
				{t("pricing.signInForPro")}
			</SignInLink>
		);
	else if (plan.data && !plan.data.checkoutOpen)
		proAction = (
			<p className="text-muted-foreground">{t("pricing.checkoutClosed")}</p>
		);
	else
		proAction = (
			<Button
				size="lg"
				className="w-full"
				disabled={pending !== null || plan.isPending}
				aria-busy={pending === "checkout"}
				onClick={() =>
					void leaveFor("checkout", () => begin({ data: { interval } }))
				}
			>
				{t("pricing.getPro")}
			</Button>
		);

	return (
		<section
			aria-label={page.eyebrow}
			className="flex flex-col gap-6"
			id="plans"
		>
			{returned && userId ? (
				<Alert role="status">
					<AlertTitle>
						{t(isPro ? "pricing.proStarted" : "pricing.proConfirming")}
					</AlertTitle>
					<AlertDescription>
						{t(isPro ? "pricing.proStartedNext" : "pricing.proConfirmingNext")}
					</AlertDescription>
				</Alert>
			) : null}
			{checkout === "pro-cancel" ? (
				<Alert role="status">
					<AlertDescription>{t("pricing.checkoutCanceled")}</AlertDescription>
				</Alert>
			) : null}
			{balance ? <Credits balance={balance} /> : null}
			<ToggleGroup
				variant="outline"
				aria-label={page.interval.label}
				value={[interval]}
				disallowEmptySelection
				onValueChange={([value]) => {
					if (value === "month" || value === "year") setInterval(value);
				}}
			>
				<ToggleGroupItem value="month">{page.interval.month}</ToggleGroupItem>
				<ToggleGroupItem value="year">
					{page.interval.year}
					<span className="text-xs">{page.interval.saving}</span>
				</ToggleGroupItem>
			</ToggleGroup>
			<div className="pricing-grid">
				<Card className="pricing-offer">
					<CardHeader>
						<CardTitle>
							<h2>{page.free.name}</h2>
						</CardTitle>
						<CardDescription>{page.free.summary}</CardDescription>
					</CardHeader>
					<CardContent className="flex grow flex-col gap-6">
						<div className="min-h-20">
							<p className="flex flex-wrap items-baseline gap-2">
								<span className="pricing-price">{page.free.price}</span>
								<span className="text-muted-foreground">{page.free.unit}</span>
							</p>
						</div>
						<Features items={page.free.features} />
					</CardContent>
					<CardFooter>
						<AppLink
							to="/connector"
							className={buttonVariants({
								variant: "outline",
								size: "lg",
								className: "w-full",
							})}
						>
							{t("pricing.connect")}
						</AppLink>
					</CardFooter>
				</Card>
				<Card className="pricing-offer" data-offer="pro">
					<CardHeader>
						<CardTitle>
							<h2>{page.pro.name}</h2>
						</CardTitle>
						<CardDescription>{page.pro.summary}</CardDescription>
					</CardHeader>
					<CardContent className="flex grow flex-col gap-6">
						<div className="min-h-20" aria-live="polite">
							<p className="flex flex-wrap items-baseline gap-2">
								<span className="pricing-price">
									{dollars(price.unitAmount)}
								</span>
								<span className="text-muted-foreground">
									{interval === "month"
										? page.pro.unitMonth
										: page.pro.unitYear}
								</span>
							</p>
							{interval === "year" ? (
								<p className="mt-1 text-muted-foreground">
									{page.pro.yearNote}
								</p>
							) : null}
						</div>
						<Features items={page.pro.features} />
					</CardContent>
					<CardFooter className="flex-col items-stretch gap-3">
						{isPro ? (
							<p role="status" className="flex items-center gap-2 font-medium">
								<CheckIcon className="size-4" aria-hidden="true" />
								{t("pricing.proActive")}
							</p>
						) : null}
						{proAction}
						{failure ? (
							<Alert variant="destructive">
								<AlertDescription>
									{t(failureMessage[failure])}
								</AlertDescription>
							</Alert>
						) : null}
					</CardFooter>
				</Card>
			</div>
		</section>
	);
}
