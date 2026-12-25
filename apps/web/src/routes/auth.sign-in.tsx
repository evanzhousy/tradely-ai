import { createFileRoute } from "@tanstack/react-router";
import { Alert, AlertDescription } from "@tradely/ui/components/alert";
import { Button, buttonVariants } from "@tradely/ui/components/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@tradely/ui/components/card";
import { DotPattern } from "@tradely/ui/components/dot-pattern";
import {
	Field,
	FieldGroup,
	FieldLabel,
	FieldSeparator,
} from "@tradely/ui/components/field";
import { Form } from "@tradely/ui/components/form";
import { Input } from "@tradely/ui/components/input";
import { InputOTP, REGEXP_ONLY_DIGITS } from "@tradely/ui/components/input-otp";
import { InteractiveHoverButton } from "@tradely/ui/components/interactive-hover-button";
import {
	Item,
	ItemContent,
	ItemDescription,
	ItemGroup,
	ItemMedia,
	ItemTitle,
} from "@tradely/ui/components/item";
import { Link as HeroLink } from "@tradely/ui/components/link";
import { StepIndicator } from "@tradely/ui/components/step-indicator";
import { BookmarkCheckIcon, BookOpenIcon, ListChecksIcon } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import {
	clearPendingAuthSignIn,
	markPendingAuthSignIn,
} from "@/analytics/auth-sign-in";
import { useAnalytics } from "@/analytics/context";
import { authClient, authIsConfigured, useAuth } from "@/auth/client";
import { safeReturnTo } from "@/auth/redirect";
import { useI18n } from "@/i18n/provider";
import { pageHead } from "@/seo/pages";

export const Route = createFileRoute("/auth/sign-in")({
	validateSearch: (search: Record<string, unknown>) => ({
		returnTo: safeReturnTo(search.returnTo),
		oauthError: search.oauthError === "google" ? "google" : undefined,
	}),
	head: ({ matches }) => pageHead("/auth/sign-in", matches),
	component: SignInPage,
});

function SignInForm({
	returnTo,
	oauthFailed,
}: {
	returnTo: string;
	oauthFailed: boolean;
}) {
	const { t } = useI18n();
	const { isLoaded, isSignedIn } = useAuth();
	const { consent } = useAnalytics();
	const [email, setEmail] = useState("");
	const [code, setCode] = useState("");
	const [step, setStep] = useState<"email" | "code">("email");
	const [pending, setPending] = useState<"email" | "google" | null>(null);
	const [error, setError] = useState<string | null>(
		oauthFailed ? t("auth.googleFailed") : null,
	);
	const [cooldown, setCooldown] = useState(0);
	const markConsentedSignIn = (method: "email_otp" | "google") => {
		if (consent === "granted") markPendingAuthSignIn(method);
		else clearPendingAuthSignIn();
	};
	useEffect(() => {
		if (oauthFailed) clearPendingAuthSignIn();
	}, [oauthFailed]);
	useEffect(() => {
		if (isLoaded && isSignedIn) window.location.replace(returnTo);
	}, [isLoaded, isSignedIn, returnTo]);
	useEffect(() => {
		if (cooldown <= 0) return;
		const timer = window.setTimeout(
			() => setCooldown((value) => Math.max(0, value - 1)),
			1000,
		);
		return () => window.clearTimeout(timer);
	}, [cooldown]);

	// Each step replaces the field the reader was in, so focus follows to the new one.
	const firstStep = useRef(true);
	useEffect(() => {
		if (firstStep.current) {
			firstStep.current = false;
			return;
		}
		const field = document.getElementById(
			step === "code" ? "auth-code" : "auth-email",
		);
		(field instanceof HTMLInputElement
			? field
			: field?.querySelector("input")
		)?.focus();
	}, [step]);

	async function sendCode() {
		setPending("email");
		setError(null);
		try {
			const result = await authClient.emailOtp.sendVerificationOtp({
				email: email.trim(),
				type: "sign-in",
			});
			if (result.error) {
				setError(t("auth.sendFailed"));
				return;
			}
			setEmail(email.trim());
			setStep("code");
			setCode("");
			setCooldown(30);
		} catch {
			setError(t("auth.sendFailed"));
		} finally {
			setPending(null);
		}
	}
	async function signInWithGoogle() {
		if (pending) return;
		setPending("google");
		setError(null);
		const callback = new URL("/auth/callback", window.location.origin);
		callback.searchParams.set("returnTo", safeReturnTo(returnTo));
		markConsentedSignIn("google");
		try {
			const result = await authClient.signIn.social({
				provider: "google",
				callbackURL: callback.toString(),
				newUserCallbackURL: callback.toString(),
				errorCallbackURL: callback.toString(),
			});
			if (result.error) {
				clearPendingAuthSignIn();
				setError(t("auth.googleFailed"));
			}
		} catch {
			clearPendingAuthSignIn();
			setError(t("auth.googleFailed"));
		} finally {
			setPending(null);
		}
	}
	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (pending) return;
		if (step === "email") {
			await sendCode();
			return;
		}
		setPending("email");
		setError(null);
		markConsentedSignIn("email_otp");
		try {
			const result = await authClient.signIn.emailOtp({
				email,
				otp: code.trim(),
			});
			if (result.error || !result.data?.user?.emailVerified) {
				clearPendingAuthSignIn();
				setError(t("auth.codeFailed"));
				return;
			}
			window.location.assign(returnTo);
		} catch {
			clearPendingAuthSignIn();
			setError(t("auth.codeFailed"));
		} finally {
			setPending(null);
		}
	}
	return (
		<Form onSubmit={(event) => void submit(event)}>
			<FieldGroup>
				<StepIndicator
					current={step === "email" ? 0 : 1}
					label={t("auth.welcome")}
					steps={[
						{ id: "email", label: t("auth.email") },
						{ id: "code", label: t("auth.code") },
					]}
				/>
				{step === "email" ? (
					<>
						<Button
							type="button"
							variant="outline"
							size="lg"
							className="w-full"
							disabled={Boolean(pending) || !isLoaded}
							aria-busy={pending === "google"}
							onClick={() => void signInWithGoogle()}
						>
							<img
								src="/google-g.png"
								alt=""
								width={18}
								height={18}
								className="size-[18px]"
							/>
							{pending === "google" ? t("auth.working") : t("auth.google")}
						</Button>
						<FieldSeparator>{t("auth.orEmail")}</FieldSeparator>
					</>
				) : null}
				{step === "email" ? (
					<Field>
						<FieldLabel htmlFor="auth-email">{t("auth.email")}</FieldLabel>
						<Input
							id="auth-email"
							name="email"
							type="email"
							autoComplete="email"
							required
							maxLength={254}
							value={email}
							onChange={(event) => setEmail(event.target.value)}
							disabled={Boolean(pending)}
							aria-invalid={error ? true : undefined}
							aria-describedby={error ? "auth-error" : undefined}
						/>
					</Field>
				) : (
					<>
						<p id="auth-code-sent" className="text-muted-foreground text-sm">
							{t("auth.codeSent", { email })}
						</p>
						<Field data-invalid={Boolean(error)}>
							<FieldLabel htmlFor="auth-code">{t("auth.code")}</FieldLabel>
							<InputOTP.Root
								id="auth-code"
								name="code"
								autoComplete="one-time-code"
								inputMode="numeric"
								pattern={REGEXP_ONLY_DIGITS}
								maxLength={6}
								required
								value={code}
								onChange={(value) => setCode(value.replace(/\D/g, ""))}
								isDisabled={Boolean(pending)}
								isInvalid={Boolean(error)}
								aria-describedby={
									error ? "auth-code-sent auth-error" : "auth-code-sent"
								}
							>
								<InputOTP.Group>
									{Array.from({ length: 6 }, (_, index) => (
										<InputOTP.Slot key={index} index={index} />
									))}
								</InputOTP.Group>
							</InputOTP.Root>
						</Field>
					</>
				)}
				{error ? (
					<Alert variant="destructive" id="auth-error">
						<AlertDescription>{error}</AlertDescription>
					</Alert>
				) : null}
				<InteractiveHoverButton
					type="submit"
					size="lg"
					disabled={Boolean(pending)}
					className="w-full"
				>
					{pending === "email"
						? t("auth.working")
						: step === "email"
							? t("auth.sendCode")
							: t("auth.verifyCode")}
				</InteractiveHoverButton>
				{step === "code" ? (
					<div className="flex flex-wrap justify-between gap-2">
						<Button
							type="button"
							variant="ghost"
							disabled={Boolean(pending)}
							onClick={() => {
								setStep("email");
								setCode("");
								setError(null);
							}}
						>
							{t("auth.changeEmail")}
						</Button>
						<Button
							type="button"
							variant="ghost"
							disabled={Boolean(pending) || cooldown > 0}
							onClick={() => void sendCode()}
						>
							{cooldown > 0
								? t("auth.resendIn", { seconds: cooldown })
								: t("auth.resend")}
						</Button>
					</div>
				) : (
					<p className="text-muted-foreground text-sm">
						{t("auth.newAccount")}
					</p>
				)}
			</FieldGroup>
		</Form>
	);
}

export function SignInPage() {
	const { t, locale } = useI18n();
	const { returnTo, oauthError } = Route.useSearch();
	return (
		<main className="page-shell sign-in-layout">
			<div className="sign-in-form">
				<Card>
					<CardHeader>
						<CardTitle>
							<h1>{t("auth.welcome")}</h1>
						</CardTitle>
						<CardDescription>{t("auth.description")}</CardDescription>
					</CardHeader>
					<CardContent>
						{authIsConfigured ? (
							<SignInForm
								returnTo={returnTo}
								oauthFailed={oauthError === "google"}
							/>
						) : (
							<p role="status">{t("access.authUnavailable")}</p>
						)}
					</CardContent>
				</Card>
				<p className="text-center text-muted-foreground text-sm">
					{t("auth.termsPrefix")}{" "}
					<HeroLink href="/terms" className="underline">
						{t("footer.terms")}
					</HeroLink>{" "}
					·{" "}
					<HeroLink href="/privacy" className="underline">
						{t("footer.privacy")}
					</HeroLink>
				</p>
				<HeroLink
					href={returnTo}
					className={buttonVariants({ variant: "ghost" })}
				>
					{t("auth.back")}
				</HeroLink>
			</div>
			<section className="sign-in-story" aria-labelledby="sign-in-story-title">
				<DotPattern />
				<p className="page-eyebrow">
					{locale === "zh" ? "你的 Tradely 账户" : "Your Tradely account"}
				</p>
				<h2 id="sign-in-story-title">
					{locale === "zh"
						? "在 AI 助手里，查看期权交易者的观点。"
						: "Options traders’ views, in your assistant."}
				</h2>
				<p className="page-description">
					{locale === "zh"
						? "每个账户每月有 50 个免费额度，可在 Claude 中查询交易者数据。"
						: "Every account gets 50 free credits a month for trader data in Claude and Claude Code."}
				</p>
				<ItemGroup>
					{[
						{
							icon: BookOpenIcon,
							title: locale === "zh" ? "按股票查询" : "Ask by ticker",
							description:
								locale === "zh"
									? "看看交易者对一只股票的多空观点。"
									: "See who is bullish or bearish, with the posts behind it.",
						},
						{
							icon: ListChecksIcon,
							title: locale === "zh" ? "按交易者查询" : "Ask by trader",
							description:
								locale === "zh"
									? "查看一位交易者的近期帖子与关注的股票。"
									: "Read one trader’s recent posts and the tickers they follow.",
						},
						{
							icon: BookmarkCheckIcon,
							title: locale === "zh" ? "课程始终免费" : "Lessons stay free",
							description:
								locale === "zh"
									? "课程和网站上的交易者动态无需账户。"
									: "Lessons and the trader feed on the site need no account.",
						},
					].map((item) => (
						<Item key={item.title} render={<li />} size="sm">
							<ItemMedia variant="icon">
								<item.icon aria-hidden="true" />
							</ItemMedia>
							<ItemContent>
								<ItemTitle>{item.title}</ItemTitle>
								<ItemDescription>{item.description}</ItemDescription>
							</ItemContent>
						</Item>
					))}
				</ItemGroup>
			</section>
		</main>
	);
}
