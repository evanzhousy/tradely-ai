import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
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
import { DisclosurePanel } from "@tradely/ui/components/disclosure";
import { Spinner } from "@tradely/ui/components/spinner";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@tradely/ui/components/table";
import { useEffect, useState } from "react";
import { authIsConfigured, useAuth } from "@/auth/client";
import { PageIntro } from "@/components/page-intro";
import { PricingAccountActions } from "@/components/pricing-actions";
import { PricingPlans } from "@/components/pricing-plans";
import { SignInLink } from "@/components/sign-in-link";
import { getPricingPage } from "@/content/pricing";
import { parsePricingSearch } from "@/domain/pricing-search";
import { useI18n } from "@/i18n/provider";
import { pageHead } from "@/seo/pages";
import { getPricingSummary, verifyCoursePassCheckout } from "@/server/billing";

export const Route = createFileRoute("/pricing")({
	validateSearch: parsePricingSearch,
	head: ({ matches }) => pageHead("/pricing", matches),
	component: PricingPage,
});

function PurchaseSupport({ userId }: { userId: string }) {
	const { t } = useI18n();
	const { checkout, session_id: sessionId } = Route.useSearch();
	const load = useServerFn(getPricingSummary);
	const verify = useServerFn(verifyCoursePassCheckout);
	const history = useQuery({
		queryKey: ["historical-billing", userId],
		queryFn: () => load(),
		retry: false,
	});
	const [verification, setVerification] = useState<
		"pending" | "success" | "failed" | null
	>(null);
	useEffect(() => {
		if (checkout !== "lifetime-success") return;
		if (!sessionId) {
			setVerification("failed");
			return;
		}
		let active = true;
		setVerification("pending");
		void verify({ data: { sessionId } })
			.then(() => {
				if (!active) return;
				setVerification("success");
				void history.refetch();
			})
			.catch(() => {
				if (active) setVerification("failed");
			});
		return () => {
			active = false;
		};
	}, [checkout, sessionId, verify, history.refetch]);
	return (
		<div className="flex flex-col gap-4">
			{verification && (
				<p role="status">
					{t(
						verification === "success"
							? "pricing.verifySuccess"
							: verification === "failed"
								? "pricing.verifyFailure"
								: "pricing.restoringPurchase",
					)}
				</p>
			)}
			{history.isPending ? (
				<p role="status" className="flex items-center gap-2">
					<Spinner size="sm" aria-hidden="true" />
					{t("auth.loading")}
				</p>
			) : history.isError ||
				history.data?.access.billingState === "unavailable" ? (
				<Alert>
					<AlertTitle>{t("pricing.billingUnavailable")}</AlertTitle>
					<AlertDescription>
						<Button variant="outline" onClick={() => void history.refetch()}>
							{t("common.retry")}
						</Button>
					</AlertDescription>
				</Alert>
			) : null}
			{history.data && (
				<PricingAccountActions
					canManageBilling={history.data.access.hasStripeCustomer}
					canRestoreCoursePass={
						history.data.access.hasStripeCustomer &&
						history.data.offers.coursePassRecoveryConfigured
					}
					showCoursePassStatus={history.data.access.hasCoursePass}
					onAccessChanged={async () => {
						await history.refetch();
					}}
				/>
			)}
		</div>
	);
}

function AccountSupport() {
	const { userId, isLoaded } = useAuth();
	const { t } = useI18n();
	if (!isLoaded)
		return (
			<p role="status" className="flex items-center gap-2">
				<Spinner size="sm" aria-hidden="true" />
				{t("auth.loading")}
			</p>
		);
	return userId ? (
		<PurchaseSupport key={userId} userId={userId} />
	) : (
		<SignInLink>{t("pricing.signInHistory")}</SignInLink>
	);
}

function PricingPage() {
	const { locale, t } = useI18n();
	const { checkout } = Route.useSearch();
	const page = getPricingPage(locale);
	const [question, tool, credits] = page.compare.columns;
	return (
		<main className="page-shell pricing-page">
			<PageIntro
				eyebrow={page.eyebrow}
				title={page.title}
				description={page.intro}
			/>
			<PricingPlans checkout={checkout} />
			<section
				aria-labelledby="credit-use"
				className="flex max-w-4xl flex-col gap-4"
			>
				<h2 id="credit-use" className="font-semibold text-2xl text-display">
					{page.compareTitle}
				</h2>
				<Table className="text-base">
					<caption className="sr-only">{page.compare.caption}</caption>
					<TableHeader>
						<TableRow>
							<TableHead>{question}</TableHead>
							<TableHead className="max-sm:hidden">{tool}</TableHead>
							<TableHead className="text-right">{credits}</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{page.compare.rows.map(([ask, name, cost]) => (
							<TableRow key={ask}>
								<TableCell className="whitespace-normal">{ask}</TableCell>
								<TableCell className="font-mono text-muted-foreground text-sm max-sm:hidden">
									{name}
								</TableCell>
								<TableCell className="text-right tabular-nums">
									{cost}
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</section>
			<section className="pricing-faq" aria-labelledby="pricing-questions">
				<h2 id="pricing-questions">{page.faqTitle}</h2>
				<div className="flex flex-col divide-y divide-border">
					{page.faq.map((item) => (
						<DisclosurePanel
							key={item.question}
							headingLevel={3}
							summary={item.question}
							triggerClassName="min-h-11 py-4 font-medium text-base"
							bodyClassName="max-w-prose pb-5 text-base text-muted-foreground leading-7"
						>
							{item.answer}
						</DisclosurePanel>
					))}
				</div>
			</section>
			<Card id="past-purchases">
				<CardHeader>
					<CardTitle>
						<h2>{t("pricing.pastPurchases")}</h2>
					</CardTitle>
					<CardDescription>
						{t("pricing.pastPurchasesDescription")}
					</CardDescription>
				</CardHeader>
				<CardContent>
					{authIsConfigured ? (
						<AccountSupport />
					) : (
						<p>{t("access.authUnavailable")}</p>
					)}
				</CardContent>
			</Card>
		</main>
	);
}
