/**
 * What Tradely's connector costs, in one place: the server meters by it, Checkout charges by it, and
 * the pricing page, the connector and its plans view all print it.
 *
 * One credit is one answered request for trader data. Lessons, and requests that fail or find
 * nothing, use none.
 */
export const MCP_PLANS = {
	/** Given once, to every new account. */
	freeCredits: 50,
	/** Pro's allowance, which starts again on the first of each month (UTC). */
	proMonthlyCredits: 2_000,
	/** At or below this many credits, answers say how many are left. */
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

/** The connector's tools that answer with trader data, and so use credits. */
export const METERED_TOOLS: readonly string[] = [
	"get_trader_posts",
	"get_ticker_sentiment",
	"list_traders",
	"get_trader",
];

export type CreditBalance = {
	plan: "free" | "pro";
	/** Left to use now: Pro's month and any free credits together. */
	remaining: number;
	freeRemaining: number;
	freeGranted: number;
	/** Pro only: used and allowed this month, and when the count starts again. */
	proUsed: number;
	proAllowance: number;
	resetsAt: string | null;
};

export const dollars = (cents: number) =>
	cents % 100 === 0 ? `$${cents / 100}` : `$${(cents / 100).toFixed(2)}`;

/** The month a Pro allowance is counted in, such as `2026-12`. */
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
