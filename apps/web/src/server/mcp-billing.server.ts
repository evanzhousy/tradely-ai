import "@tanstack/react-start/server-only";

import { env } from "@tradely/env/server";
import { isExpectedBillingError } from "@/analytics/redaction";
import { BILLING_CONTRACT } from "@/domain/billing";
import {
	type BillingInterval,
	MCP_PLANS,
	subscriptionGrantsPro,
} from "@/domain/mcp-plans";
import { captureServerException } from "./analytics/posthog.server";
import { getCurrentIdentity } from "./auth.server";
import { checkoutBaseUrl, stripeClient } from "./billing.server";
import { ensureAppUser, updateStripeCustomerId } from "./users.server";

/** Pro can be bought wherever there is a Stripe key; the price is set on each Checkout Session. */
export const proCheckoutConfigured = () => Boolean(env.STRIPE_API_KEY);

/** The end of the period Pro is paid for, or null without a paid Pro subscription. */
export async function proPaidUntil(
	stripeCustomerId: string,
): Promise<Date | null> {
	const subscriptions = await stripeClient().subscriptions.list({
		customer: stripeCustomerId,
		limit: 100,
	});
	const ends = subscriptions.data
		.filter(subscriptionGrantsPro)
		.flatMap((subscription) =>
			subscription.items.data.map((item) => item.current_period_end),
		);
	return ends.length ? new Date(Math.max(...ends) * 1000) : null;
}

/** The account's Stripe Customer, created the first time it pays for something. */
export async function customerFor(
	userId: string,
	email: string,
): Promise<string> {
	const user = await ensureAppUser(userId);
	if (user.stripeCustomerId) return user.stripeCustomerId;
	const customer = await stripeClient().customers.create(
		{ email, metadata: { tradely_user_id: userId } },
		{ idempotencyKey: `tradely-customer-${userId}` },
	);
	await updateStripeCustomerId(userId, customer.id);
	return customer.id;
}

export async function beginProCheckoutImpl(interval: BillingInterval) {
	try {
		const identity = await getCurrentIdentity();
		if (!identity) throw new Error("Sign in before starting checkout");
		const baseUrl = checkoutBaseUrl();
		const customer = await customerFor(identity.userId, identity.email);
		if (await proPaidUntil(customer))
			throw new Error("Tradely Pro is already active");
		const price = MCP_PLANS.prices[interval];
		const metadata = {
			tradely_offer: MCP_PLANS.offer,
			tradely_user_id: identity.userId,
		};
		const session = await stripeClient().checkout.sessions.create({
			mode: "subscription",
			customer,
			client_reference_id: identity.userId,
			line_items: [
				{
					quantity: 1,
					price_data: {
						currency: MCP_PLANS.currency,
						unit_amount: price.unitAmount,
						recurring: { interval: price.interval },
						product_data: {
							name: MCP_PLANS.productName,
							description: `${MCP_PLANS.proMonthlyCredits.toLocaleString("en-US")} connector credits a month`,
							metadata: { tradely_offer: MCP_PLANS.offer },
						},
					},
				},
			],
			metadata,
			subscription_data: { metadata },
			branding_settings: BILLING_CONTRACT.checkoutBranding,
			success_url: `${baseUrl}/pricing?checkout=pro-success`,
			cancel_url: `${baseUrl}/pricing?checkout=pro-cancel`,
		});
		if (!session.url) throw new Error("Stripe returned no Checkout address");
		return { url: session.url };
	} catch (error) {
		if (!isExpectedBillingError(error))
			await captureServerException(error, {
				source: "billing",
				operation: "begin_pro_checkout",
				action: "pro_checkout",
			});
		throw error;
	}
}

/** The signed-in reader's plan and credits. After Checkout, `recheck` asks Stripe at once. */
export async function getPlanImpl(recheck: boolean) {
	const checkoutOpen = proCheckoutConfigured();
	const identity = await getCurrentIdentity();
	if (!identity) return { checkoutOpen, balance: null };
	const { creditBalance } = await import("./mcp-credits.server");
	return {
		checkoutOpen,
		balance: await creditBalance(identity.userId, { recheck }),
	};
}
