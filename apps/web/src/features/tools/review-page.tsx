import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
	Alert,
	AlertDescription,
	AlertTitle,
} from "@tradely/ui/components/alert";
import { Button } from "@tradely/ui/components/button";
import { Checkbox } from "@tradely/ui/components/checkbox";
import {
	Field,
	FieldDescription,
	FieldLabel,
} from "@tradely/ui/components/field";
import { Spinner } from "@tradely/ui/components/spinner";
import { Textarea } from "@tradely/ui/components/textarea";
import { useId, useState } from "react";
import { useAnalytics } from "@/analytics/context";
import { useAuth } from "@/auth/client";
import { AppLink } from "@/components/app-link";
import { PageIntro } from "@/components/page-intro";
import { SignInLink } from "@/components/sign-in-link";
import type { ReviewToolSubmission } from "@/domain/tools";
import { decideTool, getReviewPage, removeTool } from "@/server/tools";
import { reviewTime } from "./review-time";
import {
	checkToolDraft,
	type ToolDraft,
	type ToolDraftErrors,
	ToolFields,
} from "./tool-fields";

const FAILURES = {
	gone: "This submission was already decided. Reload the list.",
	refund:
		"The refund did not go through, so nothing was decided. Refund the payment in Stripe, tick the box, then reject again.",
	failed: "That did not work, and nothing was decided. Try again.",
};

function Pending({
	submission,
	onDone,
}: {
	submission: ReviewToolSubmission;
	onDone: () => void;
}) {
	const id = useId();
	const { captureException } = useAnalytics();
	const decide = useServerFn(decideTool);
	const [draft, setDraft] = useState<ToolDraft>(submission);
	const [errors, setErrors] = useState<ToolDraftErrors>({});
	const [note, setNote] = useState("");
	const [refundedInStripe, setRefundedInStripe] = useState(false);
	const [pending, setPending] = useState(false);
	const [failure, setFailure] = useState<keyof typeof FAILURES | null>(null);

	const send = async (decision: "approve" | "reject") => {
		setFailure(null);
		// A rejection keeps the sender's own words, which were valid when they were sent.
		const checked = checkToolDraft(decision === "approve" ? draft : submission);
		setErrors(checked.errors ?? {});
		if (!checked.data) return;
		setPending(true);
		try {
			const result = await decide({
				data: {
					id: submission.id,
					decision,
					listing: checked.data,
					note,
					refundedInStripe,
				},
			});
			if (result.ok) onDone();
			else setFailure(result.reason);
		} catch (error) {
			captureException(error, { source: "tools" });
			setFailure("failed");
		} finally {
			setPending(false);
		}
	};

	return (
		<li lang="en" className="flex flex-col gap-6 py-8">
			<div className="flex flex-col gap-1">
				<h3 className="font-semibold text-xl">{submission.name}</h3>
				<p className="ph-no-capture wrap-anywhere text-muted-foreground text-sm">
					Sent {reviewTime(submission.submittedAt)} by {submission.email}.{" "}
					{submission.dueAt
						? `Paid, due ${reviewTime(submission.dueAt)}.`
						: "Free review."}
				</p>
				<a
					href={submission.url}
					target="_blank"
					rel="nofollow noopener noreferrer"
					className="wrap-anywhere w-fit text-sm underline underline-offset-4"
				>
					{submission.url}
					<span className="sr-only"> (opens in a new tab)</span>
				</a>
			</div>
			<ToolFields
				value={draft}
				onChange={setDraft}
				errors={errors}
				disabled={pending}
			/>
			<Field>
				<FieldLabel htmlFor={`${id}-note`}>Note to the sender</FieldLabel>
				<Textarea
					id={`${id}-note`}
					maxLength={500}
					value={note}
					disabled={pending}
					aria-describedby={`${id}-note-hint`}
					onChange={(event) => setNote(event.target.value)}
				/>
				<FieldDescription id={`${id}-note-hint`}>
					Optional. The sender sees it beside the decision.
				</FieldDescription>
			</Field>
			{submission.dueAt ? (
				<Checkbox.Root
					isSelected={refundedInStripe}
					isDisabled={pending}
					onChange={setRefundedInStripe}
				>
					<Checkbox.Content className="flex min-h-9 cursor-pointer items-center gap-3 text-sm">
						<Checkbox.Control>
							<Checkbox.Indicator />
						</Checkbox.Control>
						I already refunded this payment in Stripe
					</Checkbox.Content>
				</Checkbox.Root>
			) : null}
			{failure ? (
				<Alert variant="destructive">
					<AlertDescription>{FAILURES[failure]}</AlertDescription>
				</Alert>
			) : null}
			<div className="flex flex-wrap gap-3">
				<Button
					disabled={pending}
					aria-busy={pending}
					onClick={() => void send("approve")}
				>
					Approve and list
				</Button>
				<Button
					variant="outline"
					disabled={pending}
					onClick={() => void send("reject")}
				>
					{submission.dueAt && !refundedInStripe
						? "Reject and refund"
						: "Reject"}
				</Button>
			</div>
		</li>
	);
}

function Listed({
	submission,
	onDone,
}: {
	submission: ReviewToolSubmission;
	onDone: () => void;
}) {
	const { captureException } = useAnalytics();
	const remove = useServerFn(removeTool);
	const [step, setStep] = useState<"idle" | "confirm" | "pending" | "failed">(
		"idle",
	);
	const take = async () => {
		setStep("pending");
		try {
			await remove({ data: { id: submission.id } });
			onDone();
		} catch (error) {
			captureException(error, { source: "tools" });
			setStep("failed");
		}
	};
	return (
		<li
			lang="en"
			className="flex flex-wrap items-center justify-between gap-3 py-3"
		>
			<span>
				<AppLink
					to="/tools/$slug"
					params={{ slug: submission.slug ?? "" }}
					className="underline underline-offset-4"
				>
					{submission.name}
				</AppLink>
				{step === "failed" ? (
					<span role="alert" className="ms-3 text-destructive text-sm">
						It is still listed. Try again.
					</span>
				) : null}
			</span>
			{step === "confirm" ? (
				<span className="flex gap-2">
					<Button
						size="sm"
						variant="destructive"
						onClick={() => void take()}
						autoFocus
					>
						Remove {submission.name}
					</Button>
					<Button size="sm" variant="ghost" onClick={() => setStep("idle")}>
						Keep
					</Button>
				</span>
			) : (
				<Button
					size="sm"
					variant="outline"
					disabled={step === "pending"}
					onClick={() => setStep("confirm")}
				>
					Remove
					<span className="sr-only">: {submission.name}</span>
				</Button>
			)}
		</li>
	);
}

export function ReviewToolsPage() {
	const { userId, isLoaded } = useAuth();
	const load = useServerFn(getReviewPage);
	const page = useQuery({
		queryKey: ["tool-review", userId],
		queryFn: () => load(),
		enabled: isLoaded,
		// A background refresh would replace a listing that is being edited.
		refetchOnWindowFocus: false,
		retry: 1,
	});
	const refresh = () => void page.refetch();
	const pending =
		page.data?.submissions.filter((item) => item.status === "pending") ?? [];
	const listed =
		page.data?.submissions.filter((item) => item.status === "approved") ?? [];
	return (
		<main lang="en" className="page-shell">
			<PageIntro
				eyebrow="Tools directory"
				title="Review submitted tools"
				description="Paid reviews come first, by the time they are due."
			/>
			{page.isPending ? (
				<p role="status" className="flex items-center gap-2">
					<Spinner size="sm" aria-hidden="true" />
					Loading submissions
				</p>
			) : page.isError ? (
				<Alert variant="destructive">
					<AlertTitle>The submissions did not load</AlertTitle>
					<AlertDescription>
						<Button variant="outline" onClick={refresh}>
							Try again
						</Button>
					</AlertDescription>
				</Alert>
			) : page.data.access === "signed_out" ? (
				<div>
					<SignInLink>Sign in to review</SignInLink>
				</div>
			) : page.data.access === "denied" ? (
				<p>This account can't review tools.</p>
			) : (
				<>
					<section aria-labelledby="pending-tools" className="max-w-3xl">
						<h2
							id="pending-tools"
							className="font-semibold text-2xl text-display"
						>
							Waiting ({pending.length})
						</h2>
						{pending.length ? (
							<ul className="divide-y divide-border">
								{pending.map((submission) => (
									<Pending
										key={submission.id}
										submission={submission}
										onDone={refresh}
									/>
								))}
							</ul>
						) : (
							<p className="mt-3 text-muted-foreground">
								Nothing is waiting for review.
							</p>
						)}
					</section>
					{listed.length ? (
						<section aria-labelledby="listed-tools" className="max-w-3xl">
							<h2
								id="listed-tools"
								className="font-semibold text-2xl text-display"
							>
								Listed from submissions
							</h2>
							<ul className="mt-3 divide-y divide-border border-border border-y">
								{listed.map((submission) => (
									<Listed
										key={submission.id}
										submission={submission}
										onDone={refresh}
									/>
								))}
							</ul>
						</section>
					) : null}
				</>
			)}
		</main>
	);
}
