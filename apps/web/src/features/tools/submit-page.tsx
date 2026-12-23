import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
	Alert,
	AlertDescription,
	AlertTitle,
} from "@tradely/ui/components/alert";
import { Breadcrumb, BreadcrumbItem } from "@tradely/ui/components/breadcrumb";
import { Button } from "@tradely/ui/components/button";
import { Spinner } from "@tradely/ui/components/spinner";
import { type FormEvent, useRef, useState } from "react";
import { useAnalytics } from "@/analytics/context";
import { billingActionFailureReason } from "@/analytics/events";
import { authIsConfigured, useAuth } from "@/auth/client";
import { AppLink } from "@/components/app-link";
import { EnglishOnlyNote } from "@/components/english-only-note";
import { PageIntro } from "@/components/page-intro";
import { SignInLink } from "@/components/sign-in-link";
import {
	MAX_PENDING_SUBMISSIONS,
	type OwnToolSubmission,
	TOOL_REVIEW,
} from "@/domain/tools";
import {
	beginToolReviewCheckout,
	getSubmitPage,
	submitTool,
} from "@/server/tools";
import { reviewTime } from "./review-time";
import {
	checkToolDraft,
	emptyToolDraft,
	type ToolDraftErrors,
	ToolFields,
} from "./tool-fields";

const PRICE = `$${TOOL_REVIEW.unitAmount / 100}`;
/** Stripe can take a few seconds to mark a payment as made. */
const CONFIRM_EVERY_MS = 3_000;
const CONFIRM_TRIES = 6;

type Notice =
	| { kind: "sent"; name: string }
	| { kind: "listed"; slug: string }
	| { kind: "waiting" | "limit" | "failed" };

function NoticeText({ notice }: { notice: Notice }) {
	switch (notice.kind) {
		case "sent":
			return `${notice.name} is waiting for review. Its status is under “Your submissions”.`;
		case "listed":
			return (
				<span lang="en">
					This tool is already in the directory.{" "}
					<AppLink
						to="/tools/$slug"
						params={{ slug: notice.slug }}
						className="underline underline-offset-4"
					>
						See its page
					</AppLink>
				</span>
			);
		case "waiting":
			return "You already sent this tool, and it is waiting for review.";
		case "limit":
			return `You have ${MAX_PENDING_SUBMISSIONS} tools waiting. Send more after one of them is reviewed.`;
		case "failed":
			return "The tool was not sent. Your answers are still here, so try again.";
	}
}

function SubmitForm({ onSent }: { onSent: () => void }) {
	const { capture, captureException } = useAnalytics();
	const submit = useServerFn(submitTool);
	const form = useRef<HTMLFormElement>(null);
	const [draft, setDraft] = useState(emptyToolDraft);
	const [errors, setErrors] = useState<ToolDraftErrors>({});
	const [pending, setPending] = useState(false);
	const [notice, setNotice] = useState<Notice | null>(null);

	const send = async (event: FormEvent) => {
		event.preventDefault();
		setNotice(null);
		const checked = checkToolDraft(draft);
		setErrors(checked.errors ?? {});
		if (!checked.data) {
			requestAnimationFrame(() =>
				form.current
					?.querySelector<HTMLElement>(
						"[data-invalid=true] :is(input, textarea, button)",
					)
					?.focus(),
			);
			return;
		}
		setPending(true);
		try {
			const result = await submit({ data: checked.data });
			if (result.ok) {
				capture("tool_submitted", {
					category: checked.data.category,
					relationship: checked.data.relationship,
				});
				setNotice({ kind: "sent", name: checked.data.name });
				setDraft(emptyToolDraft);
				onSent();
			} else
				setNotice(
					result.slug
						? { kind: "listed", slug: result.slug }
						: { kind: result.reason === "limit" ? "limit" : "waiting" },
				);
		} catch (error) {
			captureException(error, { source: "tools" });
			setNotice({ kind: "failed" });
		} finally {
			setPending(false);
		}
	};

	return (
		<form
			lang="en"
			ref={form}
			noValidate
			onSubmit={(event) => void send(event)}
			className="flex flex-col gap-6"
		>
			<ToolFields
				value={draft}
				onChange={setDraft}
				errors={errors}
				disabled={pending}
			/>
			<p className="text-muted-foreground text-sm leading-6">
				By sending this you agree to the{" "}
				<AppLink to="/terms" className="underline underline-offset-4">
					terms
				</AppLink>
				. Your account email is used only for this review and is never shown.
			</p>
			<Button
				type="submit"
				size="lg"
				className="self-start"
				disabled={pending}
				aria-busy={pending}
			>
				{pending ? "Sending" : "Send for review"}
			</Button>
			{notice ? (
				<Alert
					role={notice.kind === "sent" ? "status" : "alert"}
					variant={notice.kind === "failed" ? "destructive" : "default"}
				>
					<AlertDescription>
						<NoticeText notice={notice} />
					</AlertDescription>
				</Alert>
			) : null}
		</form>
	);
}

function statusText(submission: OwnToolSubmission): string {
	switch (submission.status) {
		case "approved":
			return "Listed";
		case "removed":
			return "No longer listed";
		case "rejected":
			return submission.refunded
				? `Not accepted. Your ${PRICE} was refunded; banks can take several days to show it.`
				: "Not accepted";
		case "pending":
			return submission.dueAt
				? `Paid. You get a decision by ${reviewTime(submission.dueAt)}.`
				: "Waiting for a free review";
	}
}

function Submission({
	submission,
	fasterReviewOpen,
}: {
	submission: OwnToolSubmission;
	fasterReviewOpen: boolean;
}) {
	const { capture, captureException } = useAnalytics();
	const begin = useServerFn(beginToolReviewCheckout);
	const [pending, setPending] = useState(false);
	const [failed, setFailed] = useState(false);
	const pay = async () => {
		const action = "tool_review_checkout";
		setPending(true);
		setFailed(false);
		capture("billing_action_started", { action });
		try {
			const { url } = await begin({ data: { id: submission.id } });
			capture("billing_action_redirected", { action });
			window.location.assign(url);
		} catch (error) {
			const reason = billingActionFailureReason(error);
			capture("billing_action_failed", { action, reason });
			if (reason === "unavailable")
				captureException(error, { source: "billing_action", action });
			setFailed(true);
			setPending(false);
		}
	};
	return (
		<li
			lang="en"
			className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
		>
			<div className="flex min-w-0 flex-col gap-1">
				<p className="wrap-anywhere font-medium">
					{submission.status === "approved" && submission.slug ? (
						<AppLink
							to="/tools/$slug"
							params={{ slug: submission.slug }}
							className="underline underline-offset-4"
						>
							{submission.name}
						</AppLink>
					) : (
						submission.name
					)}
				</p>
				<p className="text-muted-foreground text-sm">
					{statusText(submission)}
				</p>
				{submission.reviewerNote ? (
					<p className="text-sm">Reviewer: {submission.reviewerNote}</p>
				) : null}
				{failed ? (
					<p role="alert" className="text-destructive text-sm">
						Checkout did not open and you were not charged. Reload the page and
						try again.
					</p>
				) : null}
			</div>
			{submission.status === "pending" &&
			!submission.dueAt &&
			fasterReviewOpen ? (
				<Button
					variant="outline"
					className="self-start sm:shrink-0"
					disabled={pending}
					aria-busy={pending}
					onClick={() => void pay()}
				>
					Review in {TOOL_REVIEW.hours} hours for {PRICE}
					<span className="sr-only">: {submission.name}</span>
				</Button>
			) : null}
		</li>
	);
}

export type ToolCheckoutResult = "success" | "cancel";

function Account({
	userId,
	checkout,
}: {
	userId: string;
	checkout: ToolCheckoutResult | undefined;
}) {
	const load = useServerFn(getSubmitPage);
	const page = useQuery({
		queryKey: ["tool-submissions", userId],
		queryFn: () => load(),
		retry: 1,
		refetchInterval: (query) =>
			checkout === "success" &&
			!query.state.data?.submissions.some((item) => item.dueAt) &&
			query.state.dataUpdateCount < CONFIRM_TRIES
				? CONFIRM_EVERY_MS
				: false,
	});
	const submissions = page.data?.submissions ?? [];
	const paid = submissions.some((item) => item.dueAt);
	return (
		<div lang="en" className="flex flex-col gap-10">
			{checkout === "success" ? (
				<Alert role="status">
					<AlertTitle>
						{paid ? "Payment received" : "Confirming your payment"}
					</AlertTitle>
					<AlertDescription>
						{paid
							? "The decision time is shown beside your tool below."
							: "This can take a few seconds. You can leave this page; the payment is not lost."}
					</AlertDescription>
				</Alert>
			) : null}
			{checkout === "cancel" ? (
				<Alert role="status">
					<AlertDescription>
						You were not charged. Your tool keeps its place in the free review.
					</AlertDescription>
				</Alert>
			) : null}
			{page.isError ? (
				<Alert variant="destructive">
					<AlertTitle>Your submissions did not load</AlertTitle>
					<AlertDescription>
						<Button variant="outline" onClick={() => void page.refetch()}>
							Try again
						</Button>
					</AlertDescription>
				</Alert>
			) : null}
			{submissions.length ? (
				<section
					aria-labelledby="your-submissions"
					className="flex flex-col gap-2"
				>
					<h2
						id="your-submissions"
						className="font-semibold text-2xl text-display"
					>
						Your submissions
					</h2>
					<ul className="divide-y divide-border border-border border-y">
						{submissions.map((submission) => (
							<Submission
								key={submission.id}
								submission={submission}
								fasterReviewOpen={Boolean(page.data?.fasterReviewOpen)}
							/>
						))}
					</ul>
				</section>
			) : null}
			<section aria-labelledby="submit-form" className="flex flex-col gap-6">
				<h2 id="submit-form" className="font-semibold text-2xl text-display">
					About the tool
				</h2>
				<SubmitForm onSent={() => void page.refetch()} />
			</section>
		</div>
	);
}

export function SubmitToolPage({
	checkout,
}: {
	checkout: ToolCheckoutResult | undefined;
}) {
	const { userId, isLoaded } = useAuth();
	const { capture } = useAnalytics();
	return (
		<main lang="en" className="page-shell">
			<EnglishOnlyNote />
			<Breadcrumb aria-label="Breadcrumb">
				<BreadcrumbItem href="/">Home</BreadcrumbItem>
				<BreadcrumbItem href="/tools">Tools</BreadcrumbItem>
				<BreadcrumbItem>Submit a tool</BreadcrumbItem>
			</Breadcrumb>
			<PageIntro
				eyebrow="Tools directory"
				title="Submit a stock or options tool"
				description="Listing is free. Every tool is checked by hand before it appears."
			/>
			<div className="tools-submit">
				<div className="flex min-w-0 flex-col gap-10">
					{!authIsConfigured ? (
						<p>Sign-in is not available right now, so tools can't be sent.</p>
					) : !isLoaded ? (
						<p role="status" className="flex items-center gap-2">
							<Spinner size="sm" aria-hidden="true" />
							Checking your account
						</p>
					) : userId ? (
						<Account key={userId} userId={userId} checkout={checkout} />
					) : (
						<div className="flex flex-col items-start gap-4">
							<p className="max-w-prose leading-7">
								Sign in to send a tool. Your account is how you see the
								reviewer's decision, and it keeps spam out.
							</p>
							<SignInLink
								onClick={() =>
									capture("auth_sign_in_opened", { surface: "tool_submit" })
								}
							>
								Sign in to submit
							</SignInLink>
						</div>
					)}
				</div>
				<div className="flex flex-col gap-8 text-sm leading-6">
					<section
						aria-labelledby="what-gets-listed"
						className="flex flex-col gap-3"
					>
						<h2 id="what-gets-listed" className="font-semibold text-base">
							What gets listed
						</h2>
						<ul className="flex list-disc flex-col gap-2 ps-5">
							<li>
								AI analysis, data, backtesting or journal tools for US stocks or
								options.
							</li>
							<li>A working product with its price on a public page.</li>
							<li>
								No signal rooms, promised returns or services that trade your
								money for you.
							</li>
						</ul>
					</section>
					<section
						aria-labelledby="how-reviews-work"
						className="flex flex-col gap-3"
					>
						<h2 id="how-reviews-work" className="font-semibold text-base">
							How reviews work
						</h2>
						<p>
							Free reviews have no fixed date. After you send a tool, you can
							pay {PRICE} for a decision within {TOOL_REVIEW.hours} hours.
						</p>
						<p>
							The payment buys speed, not approval. If the tool is not accepted,
							you get the full amount back. It never changes a tool's position,
							and its page says that the review was paid for.
						</p>
					</section>
				</div>
			</div>
		</main>
	);
}
