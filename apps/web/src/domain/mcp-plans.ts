/**
 * What Tradely's connector costs, in one place: the server meters by it, Checkout charges by it, and
 * the pricing page, the connector and its plans view all print it.
 *
 * One credit is one answered request for trader data; a post search's further pages come with it, up
 * to `postsPerCredit`. The daily preview, lessons, and requests
 * that fail or find nothing, use none.
 */
export const MCP_PLANS = {
	/** Every account's free allowance, which starts again on the first of each month (UTC). */
	freeCredits: 50,
	/** Pro's allowance, on the same calendar. */
	proMonthlyCredits: 2_000,
	/** Posts one credit covers in one search: more than a full day's, less than a bulk export. */
	postsPerCredit: 500,
	/** At or below this many credits, answers also say what Pro costs. */
	lowCredits: 10,
	currency: "usd",
	productName: "Tradely Pro",
	/** Marks a Stripe subscription as this offer; it is what grants Pro. */
	offer: "mcp_pro",
	prices: {
		month: { unitAmount: 1_900, interval: "month" },
		year: { unitAmount: 19_000, interval: "year" },
	},
} as const;

export type BillingInterval = keyof typeof MCP_PLANS.prices;

export const PRICING_URL = "https://www.tradely.ai/pricing";

export type CreditBalance = {
	plan: "free" | "pro";
	/** Left to use now: Pro's and the free credits of this month together. */
	remaining: number;
	freeRemaining: number;
	freeGranted: number;
	/** Pro only: used and allowed this month. */
	proUsed: number;
	proAllowance: number;
	/** When both counts start again. */
	resetsAt: string;
};

export const dollars = (cents: number) =>
	cents % 100 === 0 ? `$${cents / 100}` : `$${(cents / 100).toFixed(2)}`;

/** The month credits are counted in, such as `2026-12`. */
export const creditMonth = (now = new Date()) => now.toISOString().slice(0, 7);

export const nextCreditMonth = (now = new Date()) =>
	new Date(
		Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
	).toISOString();

/** A subscription grants Pro only while it is paid up and carries the offer's mark. */
export function subscriptionGrantsPro(subscription: {
	status: string;
	metadata: Record<string, string> | null;
}): boolean {
	return (
		(subscription.status === "active" || subscription.status === "trialing") &&
		subscription.metadata?.tradely_offer === MCP_PLANS.offer
	);
}
