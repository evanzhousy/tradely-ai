import "@tanstack/react-start/server-only";

import {
	appUser,
	createDb,
	type McpCreditAccount,
	mcpCreditAccount,
} from "@tradely/db";
import { and, eq, gt, lt, or, sql } from "drizzle-orm";
import {
	type CreditBalance,
	creditMonth,
	MCP_PLANS,
	nextCreditMonth,
} from "@/domain/mcp-plans";
import { proPaidUntil } from "./mcp-billing.server";

/**
 * Credits for the connector's trader data. A request takes its credit before it runs, in one
 * conditional update, so requests sent together can't pass the limit; one that fails or finds
 * nothing gives its credit back.
 */

/** How long Stripe's last answer about a subscription is used before asking again. */
const PRO_CHECK_MS = 60 * 60_000;
/** Someone out of credits may have just paid, so they are checked again much sooner. */
const PAYWALL_CHECK_MS = 20_000;

export type CreditSource = "free" | "pro";

async function openAccount(userId: string) {
	const db = createDb();
	await db
		.insert(mcpCreditAccount)
		.values({ userId, freeGranted: MCP_PLANS.freeCredits })
		.onConflictDoNothing();
	const [row] = await db
		.select({
			account: mcpCreditAccount,
			stripeCustomerId: appUser.stripeCustomerId,
		})
		.from(mcpCreditAccount)
		.leftJoin(appUser, eq(appUser.userId, mcpCreditAccount.userId))
		.where(eq(mcpCreditAccount.userId, userId))
		.limit(1);
	if (!row) throw new Error("Unable to open the credit account");
	return row;
}

/** Asks Stripe whether Pro is paid for and stores the answer. If Stripe can't say, nothing changes. */
async function refreshPro(
	account: McpCreditAccount,
	stripeCustomerId: string | null,
	maxAgeMs: number,
): Promise<McpCreditAccount> {
	if (!stripeCustomerId) return account;
	const checked = account.proCheckedAt?.getTime() ?? 0;
	if (Date.now() - checked < maxAgeMs) return account;
	let proUntil: Date | null;
	try {
		proUntil = await proPaidUntil(stripeCustomerId);
	} catch {
		return account;
	}
	const [updated] = await createDb()
		.update(mcpCreditAccount)
		.set({ proUntil, proCheckedAt: new Date(), updatedAt: new Date() })
		.where(eq(mcpCreditAccount.userId, account.userId))
		.returning();
	return updated ?? account;
}

function balanceOf(account: McpCreditAccount): CreditBalance {
	const pro = Boolean(account.proUntil && account.proUntil > new Date());
	const month = creditMonth();
	const freeUsed = account.freeMonth === month ? account.freeUsed : 0;
	const freeRemaining = Math.max(0, account.freeGranted - freeUsed);
	const proUsed = account.proMonth === month ? account.proUsed : 0;
	const proRemaining = pro
		? Math.max(0, MCP_PLANS.proMonthlyCredits - proUsed)
		: 0;
	return {
		plan: pro ? "pro" : "free",
		remaining: proRemaining + freeRemaining,
		freeRemaining,
		freeGranted: account.freeGranted,
		proUsed,
		proAllowance: MCP_PLANS.proMonthlyCredits,
		resetsAt: nextCreditMonth(),
	};
}

export async function creditBalance(
	userId: string,
	{ recheck = false }: { recheck?: boolean } = {},
): Promise<CreditBalance> {
	const { account, stripeCustomerId } = await openAccount(userId);
	return balanceOf(
		await refreshPro(account, stripeCustomerId, recheck ? 0 : PRO_CHECK_MS),
	);
}

async function takeCredit(
	userId: string,
): Promise<{ source: CreditSource; account: McpCreditAccount } | null> {
	const db = createDb();
	const month = creditMonth();
	const [pro] = await db
		.update(mcpCreditAccount)
		.set({
			proUsed: sql`case when ${mcpCreditAccount.proMonth} = ${month} then ${mcpCreditAccount.proUsed} + 1 else 1 end`,
			proMonth: month,
			updatedAt: new Date(),
		})
		.where(
			and(
				eq(mcpCreditAccount.userId, userId),
				gt(mcpCreditAccount.proUntil, sql`now()`),
				or(
					sql`${mcpCreditAccount.proMonth} is distinct from ${month}`,
					lt(mcpCreditAccount.proUsed, MCP_PLANS.proMonthlyCredits),
				),
			),
		)
		.returning();
	if (pro) return { source: "pro", account: pro };
	const [free] = await db
		.update(mcpCreditAccount)
		.set({
			freeUsed: sql`case when ${mcpCreditAccount.freeMonth} = ${month} then ${mcpCreditAccount.freeUsed} + 1 else 1 end`,
			freeMonth: month,
			updatedAt: new Date(),
		})
		.where(
			and(
				eq(mcpCreditAccount.userId, userId),
				or(
					sql`${mcpCreditAccount.freeMonth} is distinct from ${month}`,
					lt(mcpCreditAccount.freeUsed, mcpCreditAccount.freeGranted),
				),
			),
		)
		.returning();
	return free ? { source: "free", account: free } : null;
}

/** Takes one credit, or says there is none and what the account's plan is. */
export async function useCredit(
	userId: string,
): Promise<
	| { allowed: true; source: CreditSource; balance: CreditBalance }
	| { allowed: false; balance: CreditBalance }
> {
	const { account, stripeCustomerId } = await openAccount(userId);
	const current = await refreshPro(account, stripeCustomerId, PRO_CHECK_MS);
	const taken = await takeCredit(userId);
	if (taken)
		return {
			allowed: true,
			source: taken.source,
			balance: balanceOf(taken.account),
		};
	const rechecked = await refreshPro(
		current,
		stripeCustomerId,
		PAYWALL_CHECK_MS,
	);
	const retaken =
		rechecked.proCheckedAt?.getTime() !== current.proCheckedAt?.getTime()
			? await takeCredit(userId)
			: null;
	return retaken
		? {
				allowed: true,
				source: retaken.source,
				balance: balanceOf(retaken.account),
			}
		: { allowed: false, balance: balanceOf(rechecked) };
}

export async function returnCredit(
	userId: string,
	source: CreditSource,
): Promise<void> {
	const column =
		source === "pro" ? mcpCreditAccount.proUsed : mcpCreditAccount.freeUsed;
	const value = sql`greatest(0, ${column} - 1)`;
	await createDb()
		.update(mcpCreditAccount)
		.set(source === "pro" ? { proUsed: value } : { freeUsed: value })
		.where(eq(mcpCreditAccount.userId, userId));
}
