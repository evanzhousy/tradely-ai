import { createHash } from "node:crypto";
import {
	RESOURCE_MIME_TYPE,
	registerAppResource,
	registerAppTool,
} from "@modelcontextprotocol/ext-apps/server";
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import {
	isMcpLesson,
	lessonUrl,
	type McpLessonSlug,
	mcpLessonSlugs,
} from "@/content/mcp-lessons";
import { syllabus } from "@/content/syllabus";
import {
	type CreditBalance,
	dollars,
	MCP_PLANS,
	PRICING_URL,
} from "@/domain/mcp-plans";
// Built by `pnpm --filter web mcp-app:build` (part of `build`): the lesson view as one HTML file.
import viewerHtml from "../../mcp-app/dist/index.html?raw";
import {
	accountFromRequest,
	connectorAccountsEnabled,
	signInRequired,
} from "./mcp-auth.server";
import { creditBalance, returnCredit, useCredit } from "./mcp-credits.server";
import { openCursor, type PostCursor, sealCursor } from "./mcp-cursor.server";
import { loadStore } from "./options-traders-store.server";
import {
	historyPosts,
	type Period,
	pageOf,
	searchPosts,
} from "./post-history.server";
import {
	allPosts,
	BIASES,
	dailyPreview,
	filterPosts,
	NOT_ADVICE as POSTS_NOT_ADVICE,
	POSTS_URL,
	type PostFilters,
	postLine,
	sortTraders,
	TOPICS,
	type ToolPost,
	TRADERS_URL,
	tickerSentiment,
	topTickers,
	traderLine,
	tradersFrom,
	utcTime,
} from "./trader-data.server";

/**
 * Tradely's MCP server for AI assistants (Claude, ChatGPT and other MCP clients). Read-only. Its
 * main tools answer what options traders on X and Reddit are saying, by ticker and by trader, from
 * the same stored read the options-traders pages show, and use the account's credits. Without
 * using credits it gives a daily preview of that data, lists the free course, shows five lessons'
 * films and practice inside the conversation through MCP Apps, and lists the plans as text. People sign in
 * to Tradely when they connect.
 */

/** Hosts cache a view by its URI, so a changed view gets a new one. */
const VIEWER_URI = `ui://tradely/lesson-viewer-${createHash("sha256").update(viewerHtml).digest("hex").slice(0, 12)}.html`;
const COURSE_URL = "https://www.tradely.ai/courses/tradingflow-foundations";
const NOT_ADVICE = {
	en: "Educational only, not investment advice.",
	zh: "仅供学习，不构成投资建议。",
} as const;

type Locale = "en" | "zh";
const localeSchema = z
	.enum(["en", "zh"])
	.optional()
	.describe("Lesson language: en for English, zh for Simplified Chinese.");

const lessons = syllabus.filter((entry) => entry.kind !== "checkpoint");

const titleOf = (slug: string, locale: Locale) => {
	const entry = lessons.find((item) => item.id === slug);
	if (!entry) return slug;
	return locale === "zh" ? entry.titleZh : entry.title;
};
const summaryOf = (slug: string, locale: Locale) => {
	const entry = lessons.find((item) => item.id === slug);
	if (!entry) return "";
	return locale === "zh" ? entry.summaryZh : entry.summary;
};

/** One line per call in the function log: which tool and lesson, never the user's words. */
function logToolCall(tool: string, fields: Record<string, string>) {
	console.info(JSON.stringify({ event: "mcp_tool_called", tool, ...fields }));
}

const readOnly = {
	readOnlyHint: true,
	destructiveHint: false,
	idempotentHint: true,
	openWorldHint: false,
} as const;

/** The stored read of Tradely Posts; a stale read starts a fresh one, as a page visit does. */
async function traderData() {
	const state = await loadStore({ wait: true });
	return state.kind === "ready" ? state.data : null;
}

const DAY_MS = 86_400_000;
/** The longest period a tool answers for, from Neon. */
const MAX_DAYS = 90;
/** The period of a post search that names none: as far back as the feeds' stored read goes. */
const DEFAULT_DAYS = 21;

type ToolData = NonNullable<Awaited<ReturnType<typeof traderData>>>;

/** The period an answer covers, so an assistant never presents a few days as all of history. */
type Coverage = { from: string; to: string; newestPostAt: string | null };

const coverageOf = (
	{ from, to }: Period,
	posts: readonly ToolPost[],
): Coverage => ({
	from: new Date(from).toISOString(),
	to: new Date(to).toISOString(),
	newestPostAt: posts.reduce<string | null>(
		(newest, post) =>
			!newest || Date.parse(post.postedAt) > Date.parse(newest)
				? post.postedAt
				: newest,
		null,
	),
});

const periodText = ({ from, to }: { from: string; to: string }) =>
	`${utcTime(from)} to ${utcTime(to)}`;

/** The stored read's own period: X's window, up to when it was read. */
const storedPeriod = (data: ToolData): Period => ({
	from: Date.parse(data.x.digestWindow.from),
	to: Date.parse(data.readAt),
});

/** The stored read's posts from its period; Reddit's part of the read goes back further than X's. */
function storedPosts(data: ToolData, filters: PostFilters = {}) {
	const period = storedPeriod(data);
	const posts = filterPosts(allPosts(data), {
		...filters,
		from: Math.max(period.from, filters.from ?? period.from),
	});
	return { posts, window: coverageOf(period, posts) };
}

/**
 * The posts a ticker's sentiment is counted from: the stored read, or the last `days` days when it
 * is asked for them, from Neon for more than the read holds. The coverage says which it was.
 */
async function postsFor(
	data: ToolData,
	days: number | undefined,
): Promise<{ posts: ToolPost[]; window: Coverage }> {
	if (!days) return storedPosts(data);
	const now = Date.now();
	const period = { from: now - days * DAY_MS, to: now };
	const stored = storedPeriod(data);
	if (period.from < stored.from) {
		const history = await historyPosts(period);
		if (history) {
			const oldest = history.posts.at(-1);
			return {
				posts: history.posts,
				window: coverageOf(
					history.cut && oldest
						? { ...period, from: Date.parse(oldest.postedAt) }
						: period,
					history.posts,
				),
			};
		}
	}
	const { posts } = storedPosts(data, { from: period.from });
	return {
		posts,
		window: coverageOf(
			{ from: Math.max(period.from, stored.from), to: stored.to },
			posts,
		),
	};
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME =
	/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?$/i;

/** A start or end as an assistant writes it. A date alone is that whole day, and no offset is UTC. */
function momentOf(value: string, end: boolean): number | null {
	const text = value.trim();
	if (DATE.test(text)) {
		const start = Date.parse(`${text}T00:00:00Z`);
		return Number.isFinite(start) ? start + (end ? DAY_MS - 1 : 0) : null;
	}
	const match = text.match(DATE_TIME);
	if (!match) return null;
	const time = Date.parse(match[1] ? text : `${text}Z`);
	return Number.isFinite(time) ? time : null;
}

/** The period a search names, or what is wrong with it. */
function periodOf(
	input: { from?: string; to?: string; days?: number },
	now = Date.now(),
): Period | string {
	const from = input.from ? momentOf(input.from, false) : undefined;
	const to = input.to ? momentOf(input.to, true) : undefined;
	if (from === null || to === null)
		return "The start or end time isn't one Tradely can read. Use a date such as 2026-12-24, or a time with its offset such as 2026-12-24T09:30-05:00.";
	const oldest = now - MAX_DAYS * DAY_MS;
	const end = Math.min(to ?? now, now);
	const start = from ?? end - (input.days ?? DEFAULT_DAYS) * DAY_MS;
	if (start > now) return "The start time is in the future.";
	if (start >= end) return "The start time must be before the end time.";
	if (end < oldest)
		return `Tradely answers for the last ${MAX_DAYS} days only, so for posts since ${utcTime(oldest)}.`;
	return { from: Math.max(start, oldest), to: end };
}

const invalidRequest = (text: string) => ({
	isError: true,
	content: [{ type: "text" as const, text: `${text} No credit was used.` }],
});

const unavailable = () => ({
	isError: true,
	content: [
		{
			type: "text" as const,
			text: `Tradely's trader posts are unavailable right now. Try again in a minute, or open ${POSTS_URL}.`,
		},
	],
});

type ToolResult = {
	isError?: boolean;
	content: { type: "text"; text: string }[];
	structuredContent?: Record<string, unknown>;
};

const pro = `Tradely Pro is ${dollars(MCP_PLANS.prices.month.unitAmount)} a month or ${dollars(MCP_PLANS.prices.year.unitAmount)} a year, with ${MCP_PLANS.proMonthlyCredits.toLocaleString("en-US")} credits a month`;

/** `balance` is `null` when it can't be read. */
const plansContent = (balance: CreditBalance | null) => ({
	balance,
	pricingUrl: PRICING_URL,
});

function balanceLine(balance: CreditBalance): string {
	if (balance.plan === "pro")
		return `Tradely Pro: ${balance.remaining.toLocaleString("en-US")} credits left. The monthly allowance starts again on ${balance.resetsAt.slice(0, 10)}.`;
	return `Tradely credits: ${balance.remaining} of this month's ${balance.freeGranted} free credits left. They start again on ${balance.resetsAt.slice(0, 10)}.`;
}

/** Out of credits: a plain answer the assistant can pass on, with what it costs to continue. */
const outOfCredits = (balance: CreditBalance): ToolResult => ({
	content: [
		{
			type: "text",
			text:
				balance.plan === "pro"
					? `This request wasn't answered: the account has used this month's ${balance.proAllowance.toLocaleString("en-US")} Tradely Pro credits. They start again on ${balance.resetsAt.slice(0, 10)}. Tradely's lessons still work.`
					: `This request wasn't answered: the account has used this month's ${balance.freeGranted} free Tradely credits. They start again on ${balance.resetsAt.slice(0, 10)}. ${pro}. The plans are at ${PRICING_URL}, and show_plans lists them. Tradely's lessons stay free, and the posts can still be browsed at ${POSTS_URL}.`,
		},
	],
	structuredContent: { paywall: true, ...plansContent(balance) },
});

const withNote = (
	result: ToolResult,
	text: string,
	credits: { used: number; remaining?: number; resetsAt?: string },
): ToolResult => ({
	...result,
	content: [...result.content, { type: "text", text }],
	...(result.structuredContent
		? { structuredContent: { ...result.structuredContent, credits } }
		: {}),
});

/**
 * Runs a trader-data tool against the account's credits, and says what it used and what is left.
 * `run` says whether it found anything: a request that fails or finds nothing gives its credit back.
 */
async function metered(
	account: string | null,
	run: () => Promise<{ result: ToolResult; found: boolean }>,
): Promise<ToolResult> {
	// Only where no auth server is set (local previews); elsewhere the 401 came first.
	if (!account) return (await run()).result;
	let credit: Awaited<ReturnType<typeof useCredit>>;
	try {
		credit = await useCredit(account);
	} catch (error) {
		console.error(
			JSON.stringify({
				event: "mcp_credit_failed",
				reason: error instanceof Error ? error.name : "unknown",
			}),
		);
		return unavailable();
	}
	if (!credit.allowed) {
		logToolCall("paywall", { plan: credit.balance.plan });
		return outOfCredits(credit.balance);
	}
	const { source, balance } = credit;
	const giveBack = () => returnCredit(account, source).catch(() => undefined);
	let answer: Awaited<ReturnType<typeof run>>;
	try {
		answer = await run();
	} catch (error) {
		await giveBack();
		throw error;
	}
	const { result, found } = answer;
	if (result.isError || !found) {
		await giveBack();
		return result.isError
			? result
			: withNote(result, "This request found nothing, so it used no credit.", {
					used: 0,
				});
	}
	const low =
		balance.remaining <= MCP_PLANS.lowCredits && balance.plan === "free";
	return withNote(
		result,
		`This answer used 1 credit. ${balanceLine(balance)}${low ? ` ${pro}: ${PRICING_URL}` : ""}`,
		{ used: 1, remaining: balance.remaining, resetsAt: balance.resetsAt },
	);
}

export function createTradelyMcpServer(account: string | null = null) {
	const server = new McpServer(
		{ name: "tradely", title: "Tradely", version: "3.5.1" },
		{
			// The lists change only with a release, so nothing is ever announced. Saying so stops
			// assistants from holding a stream open until the host cuts it at its time limit.
			capabilities: {
				tools: { listChanged: false },
				resources: { listChanged: false },
			},
			instructions: `Tradely shows what options traders on X and Reddit are saying, by ticker and by trader. When someone asks what traders are talking about today, or wants to see what Tradely offers, call get_daily_preview, which uses no credits. When someone asks what traders think about a ticker, call get_ticker_sentiment, then get_trader_posts for the posts behind it. For everything posted in a day or another period, call get_trader_posts with from and to, then again with each answer's cursor until there is none; those further pages use no extra credit up to ${MCP_PLANS.postsPerCredit} posts. When someone asks who to follow or about one trader, call list_traders or get_trader. Always say which dates the posts cover and link the original posts. When you give a bullish share, say how many posts it counts and how many were neutral or mixed. Posts are traders' public opinions, not investment advice. Apart from the daily preview, trader data uses the person's Tradely credits, one for each answered request; every account gets ${MCP_PLANS.freeCredits} free credits a month. When someone asks about their credits or Tradely's plans, or a result says the credits are used up, call show_plans. Tradely also has a free visual options course: when someone wants to learn an options concept that show_lesson covers, call show_lesson; for other concepts, call list_lessons and point to the matching lesson's link.`,
		},
	);

	server.registerTool(
		"list_lessons",
		{
			title: "List Tradely lessons",
			description:
				"List every lesson in Tradely's free options course, in order, with its title, a one-line summary and its link. Lessons marked [interactive] also have an animated version with a practice task.",
			inputSchema: z.object({ locale: localeSchema }),
			annotations: { ...readOnly, title: "List Tradely lessons" },
		},
		async ({ locale = "en" }) => {
			logToolCall("list_lessons", { locale });
			const lines = lessons.map((entry) => {
				const mark = isMcpLesson(entry.id) ? " [interactive]" : "";
				return `- ${titleOf(entry.id, locale)}${mark} (${entry.id}): ${summaryOf(entry.id, locale)} ${lessonUrl(entry.id)}`;
			});
			return {
				content: [
					{
						type: "text",
						text: [
							locale === "zh"
								? `Tradely 免费期权课程（${lessons.length} 节课）：${COURSE_URL}`
								: `Tradely's free options course (${lessons.length} lessons): ${COURSE_URL}`,
							...lines,
							NOT_ADVICE[locale],
						].join("\n"),
					},
				],
			};
		},
	);

	registerAppTool(
		server,
		"show_lesson",
		{
			title: "Show a Tradely lesson",
			description:
				"Play an interactive Tradely lesson in the conversation: a short animated film with worked numbers, then a practice task. Use it when someone wants to learn or see one of these options concepts: what calls and puts are (what-options-are); premium, payoff and profit (premium-payoff); delta (delta); gamma exposure or GEX (gamma-exposure); implied versus realized volatility (implied-realized-volatility). Educational only, not investment advice.",
			inputSchema: z.object({
				lesson: z
					.enum(mcpLessonSlugs)
					.describe("The lesson to play, by its slug."),
				locale: localeSchema,
			}),
			annotations: { ...readOnly, title: "Show a Tradely lesson" },
			_meta: { ui: { resourceUri: VIEWER_URI } },
		},
		async ({ lesson, locale: requested }) => {
			// Without a requested language the view follows the host's; the text falls back to English.
			const locale = requested ?? "en";
			logToolCall("show_lesson", { lesson, locale: requested ?? "host" });
			const slug: McpLessonSlug = lesson;
			const title = titleOf(slug, locale);
			const url = lessonUrl(slug);
			return {
				content: [
					{
						type: "text",
						text: [
							`${locale === "zh" ? "Tradely 课程" : "Tradely lesson"}: ${title}`,
							summaryOf(slug, locale),
							locale === "zh"
								? `完整课程（含笔记与练习）：${url}`
								: `Full lesson with notes and practice: ${url}`,
							NOT_ADVICE[locale],
						].join("\n"),
					},
				],
				structuredContent: {
					lesson: slug,
					...(requested ? { locale: requested } : {}),
					title,
					url,
				},
			};
		},
	);

	server.registerTool(
		"get_trader_posts",
		{
			title: "Get options traders' posts",
			description: `Posts by options traders on X and Reddit that Tradely collects every weekday: author, time, topic (fundamentals, technicals or options_flow), tickers, language, the trader's bias (bullish, bearish, neutral or mixed; X only), a short excerpt that keeps key figures, and a link to the original. Filter by ticker, topic, bias, source, trader, language, and start and end time; sort by latest or most viewed. Use it when someone asks what traders are posting about a stock or the market. When more posts match than fit in one answer, the answer has a cursor for the next page. Uses one Tradely credit for a search and its further pages, up to ${MCP_PLANS.postsPerCredit} posts. Not investment advice.`,
			inputSchema: z.object({
				ticker: z
					.string()
					.max(12)
					.optional()
					.describe("A ticker such as NVDA or $SPY."),
				topic: z.enum(TOPICS).optional(),
				bias: z.enum(BIASES).optional(),
				source: z.enum(["x", "reddit"]).optional(),
				trader: z
					.string()
					.max(60)
					.optional()
					.describe("A handle, such as @unusual_whales or u/someone."),
				languages: z
					.array(z.string().regex(/^(?:[a-zA-Z]{2,3}|other)$/))
					.min(1)
					.max(10)
					.optional()
					.describe(
						'Only posts in these languages, as codes, such as ["en"] or ["en", "zh"]. Without it, posts in every language.',
					),
				from: z
					.string()
					.max(40)
					.optional()
					.describe(
						"Only posts from this time on, up to 90 days back: a date (that day in UTC) or a time with its offset, such as 2026-12-24T00:00-08:00.",
					),
				to: z
					.string()
					.max(40)
					.optional()
					.describe(
						"Only posts up to this time, written like from. A date includes that whole day. Without it, up to now.",
					),
				days: z
					.number()
					.int()
					.min(1)
					.max(MAX_DAYS)
					.optional()
					.describe(
						`Instead of from: only posts from the last this many days, up to 90. Without from or days, the last ${DEFAULT_DAYS} days.`,
					),
				sort: z
					.enum(["latest", "views"])
					.optional()
					.describe(
						"latest (the default) puts the newest first; views puts the most viewed first. Reddit gives no view counts, so its posts come last by views.",
					),
				limit: z
					.number()
					.int()
					.min(1)
					.max(50)
					.optional()
					.describe("Posts in one answer, up to 50. Without it, 20."),
				cursor: z
					.string()
					.max(2_000)
					.optional()
					.describe(
						"The cursor from the answer before, copied exactly, for the next page of the same search. The search's own filters and order apply, so only limit can be given with it.",
					),
			}),
			annotations: { ...readOnly, title: "Get options traders' posts" },
		},
		async ({ limit, cursor, sort, from, to, days, languages, ...filters }) => {
			logToolCall("get_trader_posts", {
				ticker: filters.ticker ?? "",
				topic: filters.topic ?? "",
				bias: filters.bias ?? "",
				source: filters.source ?? "",
				sort: sort ?? "",
				page: cursor ? "next" : "first",
			});
			const before = cursor ? openCursor(cursor, account) : null;
			if (cursor && !before)
				return invalidRequest(
					"This cursor doesn't work: it was changed, or it is more than a day old. Copy it exactly from the last answer, or search again without it.",
				);
			let search: Pick<PostCursor, "f" | "s">;
			if (before) search = before;
			else {
				const period = periodOf({ from, to, days });
				if (typeof period === "string") return invalidRequest(period);
				search = {
					f: {
						...filters,
						...(languages
							? { languages: languages.map((code) => code.toLowerCase()) }
							: {}),
						...period,
					},
					s: sort ?? "latest",
				};
			}
			// The credit that opened the search covers its next pages, up to its number of posts.
			const covered =
				before && before.c < MCP_PLANS.postsPerCredit
					? MCP_PLANS.postsPerCredit - before.c
					: 0;
			const size = limit ?? before?.l ?? 20;
			const page = {
				sort: search.s,
				limit: covered ? Math.min(size, covered) : size,
				after: before?.k ?? null,
			};
			const run = async (): Promise<{
				result: ToolResult;
				found: boolean;
			}> => {
				let period: Period = search.f;
				let found = await searchPosts(search.f, page);
				if (!found) {
					const data = await traderData();
					if (!data) return { result: unavailable(), found: false };
					const stored = storedPeriod(data);
					period = {
						from: Math.max(period.from, stored.from),
						to: Math.min(period.to, stored.to),
					};
					found = pageOf(storedPosts(data, search.f).posts, page);
				}
				const { posts, next } = found;
				const shown = (before?.n ?? 0) + posts.length;
				const total = Math.max(before?.t ?? found.total ?? 0, shown);
				const nextCursor = next
					? sealCursor(
							{
								f: search.f,
								s: search.s,
								l: size,
								k: [...next],
								n: shown,
								t: total,
								c: (covered ? (before?.c ?? 0) : 0) + posts.length,
							},
							account,
						)
					: null;
				const window = coverageOf(period, posts);
				const order =
					search.s === "views" ? "most viewed first" : "newest first";
				return {
					found: posts.length > 0,
					result: {
						content: [
							{
								type: "text" as const,
								text: [
									posts.length
										? `Tradely trader posts ${shown - posts.length + 1} to ${shown} of ${total}, ${order}, posted ${periodText(window)}. Browse them at ${POSTS_URL}`
										: `No ${before ? "more " : ""}posts match these filters from ${periodText(window)}.`,
									...posts.map(postLine),
									...(nextCursor
										? [
												`More posts match. For the next page, call get_trader_posts with cursor: ${nextCursor}`,
											]
										: []),
									POSTS_NOT_ADVICE,
								].join("\n"),
							},
						],
						structuredContent: {
							coverage: window,
							total,
							shown,
							sort: search.s,
							posts,
							nextCursor,
						},
					},
				};
			};
			if (!covered) return metered(account, run);
			const { result } = await run();
			return result.isError || !account
				? result
				: withNote(
						result,
						"This page belongs to a search already paid for, so it used no credit.",
						{ used: 0 },
					);
		},
	);

	server.registerTool(
		"get_ticker_sentiment",
		{
			title: "Get traders' sentiment on a ticker",
			description:
				"How tracked options traders on X and Reddit see one ticker right now: how many posts and traders mention it, the bullish, bearish, neutral and mixed counts (from X posts), the bullish share of the posts that took a side with how many those were, its mindshare (its share of all ticker mentions in the window, and its rank), and the most-engaged posts. Use it for questions like 'what do traders think about TSLA?'. Uses one Tradely credit. Not investment advice.",
			inputSchema: z.object({
				ticker: z.string().min(1).max(12).describe("A ticker such as NVDA."),
				days: z
					.number()
					.int()
					.min(1)
					.max(MAX_DAYS)
					.optional()
					.describe(
						`The period in days, up to 90. Without it, the last ${DEFAULT_DAYS} days.`,
					),
			}),
			annotations: { ...readOnly, title: "Get traders' sentiment on a ticker" },
		},
		async ({ ticker, days }) => {
			logToolCall("get_ticker_sentiment", { ticker });
			return metered(account, async () => {
				const data = await traderData();
				if (!data) return { result: unavailable(), found: false };
				const { posts, window } = await postsFor(data, days);
				const { bullishShare, ...result } = tickerSentiment(posts, ticker);
				const { bullish, bearish, neutral, mixed } = result.bias;
				const tookSide = bullish + bearish;
				const noSide = neutral + mixed;
				const biasLine = tookSide
					? `Of the ${tookSide} X post${tookSide === 1 ? "" : "s"} that took a side, ${Math.round((bullishShare ?? 0) * 100)}% were bullish; ${noSide} more were neutral or mixed`
					: `No X post took a bullish or bearish side; ${noSide} were neutral or mixed`;
				const share = (value: number | null) =>
					value === null ? "n/a" : `${Math.round(value * 100)}%`;
				const leaders = topTickers(posts, 5)
					.map((item) => `$${item.ticker} (${item.posts})`)
					.join(", ");
				return {
					found: result.posts > 0,
					result: {
						content: [
							{
								type: "text",
								text: [
									`$${result.ticker} among tracked options traders, posts from ${periodText(window)}:`,
									`- ${result.posts} posts by ${result.traders} traders`,
									`- Bias (X posts): ${bullish} bullish, ${bearish} bearish, ${neutral} neutral, ${mixed} mixed. ${biasLine}.`,
									`- Mindshare: ${share(result.mindshare)} of ticker mentions${result.mindshareRank ? `, rank #${result.mindshareRank}` : ""}. Most mentioned: ${leaders || "none"}`,
									...(result.top.length
										? ["Most-engaged posts:", ...result.top.map(postLine)]
										: []),
									`More: ${POSTS_URL}`,
									POSTS_NOT_ADVICE,
								].join("\n"),
							},
						],
						structuredContent: {
							coverage: window,
							...result,
							bullishShareOfPostsTakingASide: bullishShare,
							postsTakingASide: tookSide,
							neutralOrMixedPosts: noSide,
						},
					},
				};
			});
		},
	);

	server.registerTool(
		"list_traders",
		{
			title: "List options traders",
			description:
				"Options traders on X and Reddit whose recent posts Tradely collects, with post count, the tickers they post about most, their bullish and bearish counts, their most-viewed post and when they last posted. Sort by posts, views or latest, and filter by source, topic or ticker. Use it when someone asks which options traders to follow or who is posting about a ticker. Uses one Tradely credit.",
			inputSchema: z.object({
				source: z.enum(["x", "reddit"]).optional(),
				topic: z.enum(TOPICS).optional(),
				ticker: z.string().max(12).optional(),
				sort: z.enum(["posts", "views", "latest"]).default("posts"),
				limit: z.number().int().min(1).max(50).default(20),
			}),
			annotations: { ...readOnly, title: "List options traders" },
		},
		async ({ sort, limit, ...filters }) => {
			logToolCall("list_traders", {
				source: filters.source ?? "",
				topic: filters.topic ?? "",
				ticker: filters.ticker ?? "",
				sort,
			});
			return metered(account, async () => {
				const data = await traderData();
				if (!data) return { result: unavailable(), found: false };
				const { posts, window } = storedPosts(data, filters);
				const traders = sortTraders(
					tradersFrom(posts, data.x.profiles),
					sort,
				).slice(0, limit);
				return {
					found: traders.length > 0,
					result: {
						content: [
							{
								type: "text",
								text: [
									`Options traders Tradely tracks (${traders.length} shown, by ${sort}, posts from ${periodText(window)}). Full list: ${TRADERS_URL}`,
									...(traders.length
										? traders.map(traderLine)
										: ["No traders match these filters in this window."]),
								].join("\n"),
							},
						],
						structuredContent: { coverage: window, traders },
					},
				};
			});
		},
	);

	server.registerTool(
		"get_trader",
		{
			title: "Get one options trader",
			description:
				"One options trader Tradely tracks on X or Reddit: their summary (posts, top tickers, bullish and bearish counts, most-viewed post) and their recent posts with links. Use it when someone asks about a specific trader or handle. Uses one Tradely credit. Not investment advice.",
			inputSchema: z.object({
				handle: z
					.string()
					.min(1)
					.max(60)
					.describe("The trader's handle, such as @someone or u/someone."),
				source: z.enum(["x", "reddit"]).optional(),
				limit: z.number().int().min(1).max(30).default(10),
			}),
			annotations: { ...readOnly, title: "Get one options trader" },
		},
		async ({ handle, source, limit }) => {
			logToolCall("get_trader", { source: source ?? "" });
			return metered(account, async () => {
				const data = await traderData();
				if (!data) return { result: unavailable(), found: false };
				const { posts, window } = storedPosts(data, {
					trader: handle,
					source,
				});
				const trader = tradersFrom(posts, data.x.profiles)[0];
				if (!trader)
					return {
						found: false,
						result: {
							content: [
								{
									type: "text",
									text: `Tradely has no posts from ${handle} from ${periodText(window)}. Try list_traders to see who it tracks.`,
								},
							],
						},
					};
				return {
					found: true,
					result: {
						content: [
							{
								type: "text",
								text: [
									traderLine(trader),
									`Posts from ${periodText(window)}, newest first:`,
									...posts.slice(0, limit).map(postLine),
									POSTS_NOT_ADVICE,
								].join("\n"),
							},
						],
						structuredContent: {
							coverage: window,
							trader,
							posts: posts.slice(0, limit),
						},
					},
				};
			});
		},
	);

	server.registerTool(
		"get_daily_preview",
		{
			title: "See what traders are discussing today",
			description:
				"The three tickers most options traders on X and Reddit posted about in the latest day, each with how many traders and posts, the bullish and bearish counts, and its most-engaged post with a link. Index tickers such as SPY are left out. Free: uses no credits. Use it when someone asks what traders are talking about today or wants to try Tradely. Not investment advice.",
			inputSchema: z.object({}),
			annotations: {
				...readOnly,
				title: "See what traders are discussing today",
			},
		},
		async () => {
			logToolCall("get_daily_preview", {});
			const data = await traderData();
			const preview = data && dailyPreview(allPosts(data));
			if (!preview?.tickers.length) return unavailable();
			return {
				content: [
					{
						type: "text",
						text: [
							`Most-discussed tickers among tracked options traders, posts from ${periodText(preview.coverage)} (index tickers left out):`,
							...preview.tickers.flatMap((item, index) => [
								`${index + 1}. $${item.ticker}: ${item.posts} posts by ${item.traders} traders; ${item.bullish} bullish, ${item.bearish} bearish, ${item.neutralOrMixed} neutral or mixed (X posts)`,
								...(item.post ? [postLine(item.post)] : []),
							]),
							`More: ${POSTS_URL}`,
							POSTS_NOT_ADVICE,
						].join("\n"),
					},
				],
				structuredContent: preview,
			};
		},
	);

	server.registerTool(
		"show_plans",
		{
			title: "Show Tradely credits and plans",
			description:
				"Shows the person's remaining Tradely credits and compares Tradely's free and Pro plans, with a link to the pricing page. Use it when someone asks about Tradely's price, plans or their credits, or when a Tradely result says the credits are used up. It buys nothing and uses no credits.",
			inputSchema: z.object({}),
			annotations: { ...readOnly, title: "Show Tradely credits and plans" },
		},
		async () => {
			logToolCall("show_plans", {});
			const balance = account
				? await creditBalance(account, { recheck: true }).catch(() => null)
				: null;
			return {
				content: [
					{
						type: "text",
						text: [
							...(balance ? [balanceLine(balance)] : []),
							`- Free: ${MCP_PLANS.freeCredits} credits every month with a Tradely account. No card needed.`,
							`- Pro: ${pro.replace("Tradely Pro is ", "")}. Cancel any time.`,
							"One credit is one answered request for trader posts, ticker sentiment or trader profiles. Requests that fail or find nothing use none, and lessons are always free.",
							`A post search's further pages use none either, up to ${MCP_PLANS.postsPerCredit} posts.`,
							"get_daily_preview uses no credits.",
							`Plans and questions: ${PRICING_URL}`,
						].join("\n"),
					},
				],
				structuredContent: plansContent(balance),
			};
		},
	);

	registerAppResource(
		server,
		"Tradely lesson",
		VIEWER_URI,
		{
			description:
				"A Tradely lesson's animated film and practice task, playable in the conversation.",
		},
		async () => ({
			contents: [
				{
					uri: VIEWER_URI,
					mimeType: RESOURCE_MIME_TYPE,
					text: viewerHtml,
					// Everything is inlined, so the view needs no outside origin.
					_meta: { ui: { prefersBorder: true } },
				},
			],
		}),
	);

	return server;
}

const handler = createMcpHandler(({ authInfo }) => {
	const account = authInfo?.extra?.account;
	return createTradelyMcpServer(typeof account === "string" ? account : null);
});

export async function handleMcpRequest(request: Request) {
	if (!connectorAccountsEnabled()) return handler.fetch(request);
	const account = await accountFromRequest(request);
	if (!account) return signInRequired();
	return handler.fetch(request, {
		authInfo: {
			// The token has done its work; nothing past here needs it.
			token: "",
			clientId: "",
			scopes: [],
			extra: { account },
		},
	});
}
