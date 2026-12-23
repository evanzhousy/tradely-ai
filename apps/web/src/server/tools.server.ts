import "@tanstack/react-start/server-only";

import { randomUUID } from "node:crypto";
import { createDb, type ToolSubmissionRow, toolSubmission } from "@tradely/db";
import { env } from "@tradely/env/server";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import Stripe from "stripe";
import { isExpectedBillingError } from "@/analytics/redaction";
import { curatedTools } from "@/content/tools.server";
import { BILLING_CONTRACT } from "@/domain/billing";
import {
	MAX_PENDING_SUBMISSIONS,
	type OwnToolSubmission,
	type ReviewToolSubmission,
	reviewDueAt,
	TOOL_REVIEW,
	type Tool,
	type ToolListing,
	type ToolSubmissionInput,
	type ToolSubmissionStatus,
	toolSite,
	toolSlug,
	toolSubmissionSchema,
} from "@/domain/tools";
import { captureServerException } from "./analytics/posthog.server";
import { getCurrentIdentity } from "./auth.server";
import { checkoutBaseUrl, stripeClient } from "./billing.server";
import { customerFor } from "./mcp-billing.server";
import { findAppUser } from "./users.server";

/** In `app_user.access_overrides.features`, lets an account review submissions. */
const REVIEWER_FEATURE = "tools-review";
const LISTINGS_TTL_MS = 60_000;

let approvedCache: { at: number; tools: Tool[] } | null = null;

const listingFields = (row: ToolSubmissionRow): ToolSubmissionInput =>
	toolSubmissionSchema.parse(row);

function asTool(row: ToolSubmissionRow): Tool[] {
	const fields = toolSubmissionSchema.safeParse(row);
	if (!fields.success || !row.slug) return [];
	const { relationship, ...listing } = fields.data;
	return [
		{
			...listing,
			slug: row.slug,
			checked: (row.reviewedAt ?? row.submittedAt).toISOString().slice(0, 10),
			submittedBy: relationship,
			paidReview: Boolean(row.paidAt),
		},
	];
}

/** Approved submissions. If the database can't answer, the curated listings still show. */
async function approvedTools(): Promise<Tool[]> {
	if (!env.DATABASE_URL) return [];
	if (approvedCache && Date.now() - approvedCache.at < LISTINGS_TTL_MS)
		return approvedCache.tools;
	try {
		const rows = await createDb()
			.select()
			.from(toolSubmission)
			.where(eq(toolSubmission.status, "approved"));
		approvedCache = { at: Date.now(), tools: rows.flatMap(asTool) };
	} catch (error) {
		await captureServerException(error, {
			source: "tools",
			operation: "approved_listings",
		});
		// Keep the last good answer, and wait before asking again.
		approvedCache = { at: Date.now(), tools: approvedCache?.tools ?? [] };
	}
	return approvedCache.tools;
}

/** Every listing, in name order. Payment never changes the order. */
export async function allTools(): Promise<Tool[]> {
	return [...curatedTools, ...(await approvedTools())].sort((a, b) =>
		a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
	);
}

export async function toolListImpl(): Promise<ToolListing[]> {
	return (await allTools()).map(
		({ detail: _detail, note: _note, ...listing }) => listing,
	);
}

export async function toolPageImpl(slug: string) {
	const tools = await allTools();
	const tool = tools.find((item) => item.slug === slug);
	if (!tool) return null;
	return {
		tool,
		related: tools
			.filter((item) => item.category === tool.category && item !== tool)
			.map(({ slug, name, summary }) => ({ slug, name, summary })),
	};
}

async function requireIdentity() {
	const identity = await getCurrentIdentity();
	if (!identity) throw new Error("Sign in to submit a tool");
	return identity;
}

async function isReviewer(userId: string): Promise<boolean> {
	const user = await findAppUser(userId);
	return Boolean(user?.accessOverrides?.features?.includes(REVIEWER_FEATURE));
}

async function requireReviewer() {
	const identity = await requireIdentity();
	if (!(await isReviewer(identity.userId)))
		throw new Error("This account can't review tools");
	return identity;
}

function asOwn(row: ToolSubmissionRow): OwnToolSubmission {
	return {
		id: row.id,
		name: row.name,
		status: row.status as ToolSubmissionStatus,
		slug: row.slug,
		reviewerNote: row.reviewerNote,
		submittedAt: row.submittedAt.toISOString(),
		dueAt: row.paidAt ? reviewDueAt(row.paidAt).toISOString() : null,
		refunded: Boolean(row.refundedAt),
	};
}

/**
 * Asks Stripe whether a submission's Checkout Session was paid, and records it. There is no webhook,
 * so this runs whenever the sender or the reviewer opens their list, and before any decision.
 */
async function settlePayment(
	row: ToolSubmissionRow,
	{ close = false } = {},
): Promise<ToolSubmissionRow> {
	if (row.paidAt || !row.stripeCheckoutSessionId) return row;
	const stripe = stripeClient();
	let session = await stripe.checkout.sessions.retrieve(
		row.stripeCheckoutSessionId,
	);
	if (close && session.status === "open") {
		// A decision ends the offer. If the payment lands first, Stripe refuses and it is read again.
		session = await stripe.checkout.sessions
			.expire(session.id)
			.catch(() => stripe.checkout.sessions.retrieve(session.id));
		if (session.status === "open")
			throw new Error("The open Stripe checkout could not be closed");
	}
	if (
		session.payment_status !== "paid" ||
		session.metadata?.tradely_offer !== TOOL_REVIEW.offer ||
		session.metadata?.tradely_submission_id !== row.id
	)
		return row;
	const paymentIntent =
		typeof session.payment_intent === "string"
			? session.payment_intent
			: (session.payment_intent?.id ?? null);
	const [paid] = await createDb()
		.update(toolSubmission)
		.set({
			// The clock starts when Checkout opened, which is never later than the payment.
			paidAt: new Date(session.created * 1000),
			stripePaymentIntentId: paymentIntent,
		})
		.where(eq(toolSubmission.id, row.id))
		.returning();
	return paid ?? row;
}

/** For lists: a Stripe problem on one row must not hide the others. */
async function settleForList(row: ToolSubmissionRow) {
	if (row.status !== "pending") return row;
	try {
		return await settlePayment(row);
	} catch (error) {
		await captureServerException(error, {
			source: "tools",
			operation: "settle_review_payment",
		});
		return row;
	}
}

export async function submitPageImpl() {
	const identity = await getCurrentIdentity();
	const fasterReviewOpen = Boolean(env.STRIPE_API_KEY);
	if (!identity)
		return { signedIn: false as const, fasterReviewOpen, submissions: [] };
	const rows = await createDb()
		.select()
		.from(toolSubmission)
		.where(eq(toolSubmission.userId, identity.userId))
		.orderBy(desc(toolSubmission.submittedAt))
		.limit(50);
	return {
		signedIn: true as const,
		fasterReviewOpen,
		submissions: (await Promise.all(rows.map(settleForList))).map(asOwn),
	};
}

export type SubmitToolResult =
	| { ok: true; id: string }
	| { ok: false; reason: "listed" | "waiting" | "limit"; slug?: string };

export async function submitToolImpl(
	input: ToolSubmissionInput,
): Promise<SubmitToolResult> {
	const identity = await requireIdentity();
	const site = toolSite(input.url);
	const listed = (await allTools()).find((item) => toolSite(item.url) === site);
	if (listed) return { ok: false, reason: "listed", slug: listed.slug };
	const db = createDb();
	const waiting = await db
		.select({ url: toolSubmission.url })
		.from(toolSubmission)
		.where(
			and(
				eq(toolSubmission.userId, identity.userId),
				eq(toolSubmission.status, "pending"),
			),
		);
	if (waiting.some((row) => toolSite(row.url) === site))
		return { ok: false, reason: "waiting" };
	if (waiting.length >= MAX_PENDING_SUBMISSIONS)
		return { ok: false, reason: "limit" };
	const id = randomUUID();
	await db.insert(toolSubmission).values({
		...input,
		id,
		userId: identity.userId,
		email: identity.email,
	});
	return { ok: true, id };
}

export async function beginToolReviewCheckoutImpl(id: string) {
	try {
		const identity = await getCurrentIdentity();
		if (!identity) throw new Error("Sign in before starting checkout");
		const db = createDb();
		const [found] = await db
			.select()
			.from(toolSubmission)
			.where(
				and(
					eq(toolSubmission.id, id),
					eq(toolSubmission.userId, identity.userId),
					eq(toolSubmission.status, "pending"),
				),
			);
		if (!found) throw new Error("This tool review was not found");
		const row = await settlePayment(found);
		if (row.paidAt) throw new Error("This tool review is already active");
		const stripe = stripeClient();
		if (row.stripeCheckoutSessionId) {
			const previous = await stripe.checkout.sessions.retrieve(
				row.stripeCheckoutSessionId,
			);
			if (previous.status === "open" && previous.url)
				return { url: previous.url };
		}
		const baseUrl = checkoutBaseUrl();
		const customer = await customerFor(identity.userId, identity.email);
		const metadata = {
			tradely_offer: TOOL_REVIEW.offer,
			tradely_submission_id: row.id,
			tradely_user_id: identity.userId,
		};
		const session = await stripe.checkout.sessions.create(
			{
				mode: "payment",
				customer,
				client_reference_id: identity.userId,
				// Cards settle at once, so a paid session is never waiting on a bank.
				payment_method_types: ["card"],
				line_items: [
					{
						quantity: 1,
						price_data: {
							currency: TOOL_REVIEW.currency,
							unit_amount: TOOL_REVIEW.unitAmount,
							product_data: {
								name: TOOL_REVIEW.productName,
								description: `A decision on ${row.name} within ${TOOL_REVIEW.hours} hours. Payment does not guarantee a listing; you get a refund if it is not accepted.`,
							},
						},
					},
				],
				metadata,
				payment_intent_data: { metadata },
				branding_settings: BILLING_CONTRACT.checkoutBranding,
				success_url: `${baseUrl}/tools/submit?checkout=success`,
				cancel_url: `${baseUrl}/tools/submit?checkout=cancel`,
			},
			// Two clicks at once get the same session, so nobody can pay twice.
			{
				idempotencyKey: `tool-review-${row.id}-${row.stripeCheckoutSessionId ?? "first"}`,
			},
		);
		if (!session.url) throw new Error("Stripe returned no Checkout address");
		await db
			.update(toolSubmission)
			.set({ stripeCheckoutSessionId: session.id })
			.where(eq(toolSubmission.id, row.id));
		return { url: session.url };
	} catch (error) {
		if (!isExpectedBillingError(error))
			await captureServerException(error, {
				source: "billing",
				operation: "begin_tool_review_checkout",
				action: "tool_review_checkout",
			});
		throw error;
	}
}

export async function reviewPageImpl() {
	const identity = await getCurrentIdentity();
	if (!identity) return { access: "signed_out" as const, submissions: [] };
	if (!(await isReviewer(identity.userId)))
		return { access: "denied" as const, submissions: [] };
	const rows = await createDb()
		.select()
		.from(toolSubmission)
		.where(inArray(toolSubmission.status, ["pending", "approved"]))
		.orderBy(asc(toolSubmission.submittedAt))
		.limit(200);
	const submissions = (await Promise.all(rows.map(settleForList))).map(
		(row): ReviewToolSubmission => ({
			...asOwn(row),
			...listingFields(row),
			email: row.email,
		}),
	);
	// Paid reviews first, by due time; the rest keep the order they arrived in.
	submissions.sort((a, b) =>
		(a.dueAt ?? "9999").localeCompare(b.dueAt ?? "9999"),
	);
	return { access: "allowed" as const, submissions };
}

async function freeSlug(name: string): Promise<string> {
	const base = toolSlug(name);
	const rows = await createDb()
		.select({ slug: toolSubmission.slug })
		.from(toolSubmission);
	const taken = new Set([
		...curatedTools.map((item) => item.slug),
		...rows.map((row) => row.slug),
	]);
	let slug = base;
	for (let next = 2; taken.has(slug); next += 1) slug = `${base}-${next}`;
	return slug;
}

export type ToolDecision = {
	id: string;
	decision: "approve" | "reject";
	listing: ToolSubmissionInput;
	note: string;
	/** The reviewer refunded by hand in Stripe, for when the key may not create refunds. */
	refundedInStripe: boolean;
};

async function refundReview(row: ToolSubmissionRow): Promise<void> {
	if (!row.stripePaymentIntentId)
		throw new Error("The payment to refund was not found");
	try {
		await stripeClient().refunds.create(
			{ payment_intent: row.stripePaymentIntentId },
			{ idempotencyKey: `tool-review-refund-${row.id}` },
		);
	} catch (error) {
		if (
			error instanceof Stripe.errors.StripeError &&
			error.code === "charge_already_refunded"
		)
			return;
		throw error;
	}
}

export async function decideToolImpl({
	id,
	decision,
	listing,
	note,
	refundedInStripe,
}: ToolDecision): Promise<
	{ ok: true } | { ok: false; reason: "gone" | "refund" }
> {
	await requireReviewer();
	const db = createDb();
	const [found] = await db
		.select()
		.from(toolSubmission)
		.where(
			and(eq(toolSubmission.id, id), eq(toolSubmission.status, "pending")),
		);
	if (!found) return { ok: false, reason: "gone" };
	const row = await settlePayment(found, { close: true });
	const reject = decision === "reject";
	if (reject && row.paidAt && !row.refundedAt && !refundedInStripe) {
		// The refund comes first: a rejection that kept the money must not be recorded.
		try {
			await refundReview(row);
		} catch (error) {
			await captureServerException(error, {
				source: "billing",
				operation: "refund_tool_review",
			});
			return { ok: false, reason: "refund" };
		}
	}
	const now = new Date();
	const [updated] = await db
		.update(toolSubmission)
		.set({
			...(reject ? {} : { ...listing, slug: await freeSlug(listing.name) }),
			status: reject ? "rejected" : "approved",
			reviewerNote: note,
			reviewedAt: now,
			...(reject && row.paidAt ? { refundedAt: row.refundedAt ?? now } : {}),
		})
		.where(and(eq(toolSubmission.id, id), eq(toolSubmission.status, "pending")))
		.returning({ id: toolSubmission.id });
	approvedCache = null;
	return updated ? { ok: true } : { ok: false, reason: "gone" };
}

/** Takes an approved listing off the site. Its row stays, so its address is not reused. */
export async function removeToolImpl(id: string) {
	await requireReviewer();
	await createDb()
		.update(toolSubmission)
		.set({ status: "removed", reviewedAt: new Date() })
		.where(
			and(eq(toolSubmission.id, id), eq(toolSubmission.status, "approved")),
		);
	approvedCache = null;
	return { ok: true as const };
}
