import { z } from "zod";

/**
 * The tools directory: AI, data and research tools for US stocks and options. Curated listings live
 * in `content/tools.server.ts`; approved submissions come from `tool_submission`. Both are a `Tool`.
 */
export const TOOL_CATEGORIES = {
	"ai-analysis": {
		name: "AI analysis",
		title: "AI stock analysis tools",
		description:
			"AI research assistants, stock scores, scanners and screeners for US stocks.",
	},
	"options-data": {
		name: "Options data and flow",
		title: "Options flow and gamma exposure tools",
		description:
			"Options flow, unusual activity, gamma exposure, option screeners and what options traders are saying.",
	},
	"data-api": {
		name: "Market data APIs and MCP",
		title: "Stock and options data APIs and MCP servers",
		description:
			"Price, options, fundamentals and alternative data you can call from code or connect to an AI assistant.",
	},
	backtesting: {
		name: "Backtesting and automation",
		title: "Options and stock backtesting tools",
		description:
			"Test a stock or options strategy on past data, then automate it.",
	},
	journals: {
		name: "Trading journals",
		title: "Trading journals for stocks and options",
		description: "Record, tag and review your own trades.",
	},
} as const;

export type ToolCategory = keyof typeof TOOL_CATEGORIES;
export const toolCategoryIds = Object.keys(TOOL_CATEGORIES) as [
	ToolCategory,
	...ToolCategory[],
];
export const isToolCategory = (value: string): value is ToolCategory =>
	Object.hasOwn(TOOL_CATEGORIES, value);

/** `unconfirmed` means that the vendor's own pages did not say, not that the answer is no. */
export const TOOL_SUPPORT = ["yes", "no", "unconfirmed"] as const;
export type ToolSupport = (typeof TOOL_SUPPORT)[number];

export const TOOL_TIMING = {
	"real-time": "Real-time",
	"paid-real-time": "Real-time on some plans",
	delayed: "Delayed",
	"end-of-day": "End of day",
	historical: "Historical",
	"own-trades": "Your own trades",
	"not-stated": "Not confirmed",
	"no-prices": "No price feed",
} as const;
export type ToolTiming = keyof typeof TOOL_TIMING;
export const toolTimingIds = Object.keys(TOOL_TIMING) as [
	ToolTiming,
	...ToolTiming[],
];

export type Tool = {
	slug: string;
	name: string;
	url: string;
	category: ToolCategory;
	/** One line, for the list. */
	summary: string;
	/** Two or three sentences, for the tool's own page. */
	detail: string;
	options: ToolSupport;
	timing: ToolTiming;
	mcp: ToolSupport;
	api: ToolSupport;
	freePlan: boolean;
	/** The lowest useful price, short enough for the list. */
	price: string;
	/** What the price, data timing, API or MCP depends on. */
	note?: string;
	/** The day the facts were last checked, as YYYY-MM-DD. */
	checked: string;
	/** Tradely's own product, or one it works with. */
	relation?: "own" | "partner";
	/** Set on approved submissions: who sent it, and whether the review was paid for. */
	submittedBy?: "maker" | "user";
	paidReview?: boolean;
};

/** What the list needs; the rest loads with the tool's own page. */
export type ToolListing = Omit<Tool, "detail" | "note">;

export const TOOL_SUPPORT_LABELS: Record<ToolSupport, string> = {
	yes: "Yes",
	no: "No",
	unconfirmed: "Not confirmed",
};

/** The paid, faster review. It buys speed only, so a rejected submission is refunded. */
export const TOOL_REVIEW = {
	unitAmount: 2_900,
	currency: "usd",
	hours: 48,
	productName: "Faster tool review",
	offer: "tool_review",
} as const;

/** How many submissions one account can have waiting at a time. */
export const MAX_PENDING_SUBMISSIONS = 5;

const text = (label: string, min: number, max: number) =>
	z
		.string()
		.trim()
		.min(min, `${label} needs at least ${min} characters.`)
		.max(max, `${label} can have at most ${max} characters.`);

export const toolSubmissionSchema = z.object({
	name: text("The name", 2, 60),
	url: z
		.string()
		.trim()
		.max(300, "The address is too long.")
		.refine((value) => {
			try {
				const url = new URL(value);
				return (
					url.protocol === "https:" &&
					url.hostname.includes(".") &&
					!url.username &&
					!url.password
				);
			} catch {
				return false;
			}
		}, "Enter a full address that starts with https://"),
	category: z.enum(toolCategoryIds),
	summary: text("The one-line summary", 20, 140),
	detail: text("The description", 40, 700),
	options: z.enum(TOOL_SUPPORT),
	timing: z.enum(toolTimingIds),
	mcp: z.enum(TOOL_SUPPORT),
	api: z.enum(TOOL_SUPPORT),
	freePlan: z.boolean(),
	price: text("The price", 2, 60),
	relationship: z.enum(["maker", "user"]),
});
export type ToolSubmissionInput = z.infer<typeof toolSubmissionSchema>;

export type ToolSubmissionStatus =
	| "pending"
	| "approved"
	| "rejected"
	| "removed";

/** A submission as its sender sees it. */
export type OwnToolSubmission = {
	id: string;
	name: string;
	status: ToolSubmissionStatus;
	slug: string | null;
	reviewerNote: string;
	submittedAt: string;
	/** When a paid review is due; null for a free one. */
	dueAt: string | null;
	refunded: boolean;
};

/** A submission as the reviewer sees it. */
export type ReviewToolSubmission = OwnToolSubmission &
	ToolSubmissionInput & { email: string };

/** Addresses that would collide with the directory's own pages. */
const RESERVED_SLUGS = new Set(["submit", "review", "category"]);

export function toolSlug(name: string): string {
	const slug = name
		.toLowerCase()
		.normalize("NFKD")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 60);
	return !slug || RESERVED_SLUGS.has(slug) ? `${slug || "tool"}-app` : slug;
}

/** Sites that many tools share, where the path tells them apart. */
const SHARED_HOSTS = new Set([
	"github.com",
	"apps.apple.com",
	"play.google.com",
	"chromewebstore.google.com",
	"chatgpt.com",
]);

/** What makes two addresses the same tool, so that one is not listed twice. */
export function toolSite(value: string): string {
	const url = new URL(value);
	const host = url.hostname.toLowerCase().replace(/^www\./, "");
	return SHARED_HOSTS.has(host)
		? `${host}${url.pathname.replace(/\/+$/, "").toLowerCase()}`
		: host;
}

/** A paid review is due this long after Checkout opened. */
export const reviewDueAt = (paidAt: Date) =>
	new Date(paidAt.getTime() + TOOL_REVIEW.hours * 3_600_000);
