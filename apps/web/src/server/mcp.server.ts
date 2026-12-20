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
// Built by `pnpm --filter web mcp-app:build` (part of `build`): the lesson view as one HTML file.
import viewerHtml from "../../mcp-app/dist/index.html?raw";
import { loadStore } from "./options-traders-store.server";
import { historyPosts } from "./post-history.server";
import {
	allPosts,
	BIASES,
	coverage,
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
} from "./trader-data.server";

/**
 * Tradely's MCP server for AI assistants (Claude, ChatGPT and other MCP clients). Read-only, no
 * sign-in. Its main tools answer what options traders on X and Reddit are saying, by ticker and by
 * trader, from the same stored read the options-traders pages show. It also lists the free course
 * and shows five lessons' films and practice inside the conversation through MCP Apps.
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

/** Days a tool answers from the feeds' stored read; a longer period is queried from Neon. */
const READ_DAYS = 7;
/** The longest period a tool answers for, from Neon. */
const MAX_DAYS = 90;

type ToolData = NonNullable<Awaited<ReturnType<typeof traderData>>>;

/**
 * The posts a tool answers from: the feeds' stored read, or for more than {@link READ_DAYS} days a
 * query of Neon, when it is the store. The coverage it returns says which period the posts cover.
 */
async function postsFor(
	data: ToolData,
	filters: PostFilters,
): Promise<{ posts: ToolPost[]; window: ReturnType<typeof coverage> }> {
	if (filters.days && filters.days > READ_DAYS) {
		const history = await historyPosts({ ...filters, days: filters.days });
		if (history)
			return {
				posts: history,
				window: {
					from: new Date(Date.now() - filters.days * 86_400_000).toISOString(),
					to: new Date().toISOString(),
					readAt: data.readAt,
				},
			};
	}
	return {
		posts: filterPosts(allPosts(data), filters),
		window: coverage(data),
	};
}

const unavailable = () => ({
	isError: true,
	content: [
		{
			type: "text" as const,
			text: `Tradely's trader posts are unavailable right now. Try again in a minute, or open ${POSTS_URL}.`,
		},
	],
});

export function createTradelyMcpServer() {
	const server = new McpServer(
		{ name: "tradely", title: "Tradely", version: "2.0.0" },
		{
			instructions:
				"Tradely shows what options traders on X and Reddit are saying, by ticker and by trader. When someone asks what traders think about a ticker, call get_ticker_sentiment, then get_trader_posts for the posts behind it. When someone asks who to follow or about one trader, call list_traders or get_trader. Always say which dates the posts cover and link the original posts. Posts are traders' public opinions, not investment advice. Tradely also has a free visual options course: when someone wants to learn an options concept that show_lesson covers, call show_lesson; for other concepts, call list_lessons and point to the matching lesson's link.",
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
			description:
				"Recent posts by options traders on X and Reddit that Tradely collects every weekday, newest first: author, date, topic (fundamentals, technicals or options_flow), tickers, the trader's bias (bullish, bearish, neutral or mixed; X only), a short excerpt and a link to the original. Filter by ticker, topic, bias, source or trader. Use it when someone asks what traders are posting about a stock or the market. Not investment advice.",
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
				days: z
					.number()
					.int()
					.min(1)
					.max(MAX_DAYS)
					.optional()
					.describe(
						"Only posts from the last this many days, up to 90. Without it, the latest read (about the last week).",
					),
				limit: z.number().int().min(1).max(50).default(20),
			}),
			annotations: { ...readOnly, title: "Get options traders' posts" },
		},
		async ({ limit, ...filters }) => {
			logToolCall("get_trader_posts", {
				ticker: filters.ticker ?? "",
				topic: filters.topic ?? "",
				bias: filters.bias ?? "",
				source: filters.source ?? "",
			});
			const data = await traderData();
			if (!data) return unavailable();
			const found = await postsFor(data, filters);
			const posts = found.posts.slice(0, limit);
			const { window } = found;
			return {
				content: [
					{
						type: "text",
						text: [
							`Tradely trader posts (${posts.length} shown, posts from ${window.from.slice(0, 10)} to ${window.to.slice(0, 10)}). Browse them at ${POSTS_URL}`,
							...(posts.length
								? posts.map(postLine)
								: ["No posts match these filters in this window."]),
							POSTS_NOT_ADVICE,
						].join("\n"),
					},
				],
				structuredContent: { coverage: window, posts },
			};
		},
	);

	server.registerTool(
		"get_ticker_sentiment",
		{
			title: "Get traders' sentiment on a ticker",
			description:
				"How tracked options traders on X and Reddit see one ticker right now: how many posts and traders mention it, the bullish, bearish, neutral and mixed counts (from X posts), the share that is bullish, its mindshare (its share of all ticker mentions in the window, and its rank), and the most-engaged posts. Use it for questions like 'what do traders think about TSLA?'. Not investment advice.",
			inputSchema: z.object({
				ticker: z.string().min(1).max(12).describe("A ticker such as NVDA."),
				days: z
					.number()
					.int()
					.min(1)
					.max(MAX_DAYS)
					.optional()
					.describe(
						"The period in days, up to 90. Without it, the latest read (about the last week).",
					),
			}),
			annotations: { ...readOnly, title: "Get traders' sentiment on a ticker" },
		},
		async ({ ticker, days }) => {
			logToolCall("get_ticker_sentiment", { ticker });
			const data = await traderData();
			if (!data) return unavailable();
			const { posts, window } = await postsFor(data, { days });
			const result = tickerSentiment(posts, ticker);
			const share = (value: number | null) =>
				value === null ? "n/a" : `${Math.round(value * 100)}%`;
			const leaders = topTickers(posts, 5)
				.map((item) => `$${item.ticker} (${item.posts})`)
				.join(", ");
			return {
				content: [
					{
						type: "text",
						text: [
							`$${result.ticker} among tracked options traders, posts from ${window.from.slice(0, 10)} to ${window.to.slice(0, 10)}:`,
							`- ${result.posts} posts by ${result.traders} traders`,
							`- Bias (X posts): ${result.bias.bullish} bullish, ${result.bias.bearish} bearish, ${result.bias.neutral} neutral, ${result.bias.mixed} mixed; bullish share ${share(result.bullishShare)}`,
							`- Mindshare: ${share(result.mindshare)} of ticker mentions${result.mindshareRank ? `, rank #${result.mindshareRank}` : ""}. Most mentioned: ${leaders || "none"}`,
							...(result.top.length
								? ["Most-engaged posts:", ...result.top.map(postLine)]
								: []),
							`More: ${POSTS_URL}`,
							POSTS_NOT_ADVICE,
						].join("\n"),
					},
				],
				structuredContent: { coverage: window, ...result },
			};
		},
	);

	server.registerTool(
		"list_traders",
		{
			title: "List options traders",
			description:
				"Options traders on X and Reddit whose recent posts Tradely collects, with post count, the tickers they post about most, their bullish and bearish counts, their most-viewed post and when they last posted. Sort by posts, views or latest, and filter by source, topic or ticker. Use it when someone asks which options traders to follow or who is posting about a ticker.",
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
			const data = await traderData();
			if (!data) return unavailable();
			const traders = sortTraders(
				tradersFrom(filterPosts(allPosts(data), filters), data.x.profiles),
				sort,
			).slice(0, limit);
			const window = coverage(data);
			return {
				content: [
					{
						type: "text",
						text: [
							`Options traders Tradely tracks (${traders.length} shown, by ${sort}, posts from ${window.from.slice(0, 10)} to ${window.to.slice(0, 10)}). Full list: ${TRADERS_URL}`,
							...(traders.length
								? traders.map(traderLine)
								: ["No traders match these filters in this window."]),
						].join("\n"),
					},
				],
				structuredContent: { coverage: window, traders },
			};
		},
	);

	server.registerTool(
		"get_trader",
		{
			title: "Get one options trader",
			description:
				"One options trader Tradely tracks on X or Reddit: their summary (posts, top tickers, bullish and bearish counts, most-viewed post) and their recent posts with links. Use it when someone asks about a specific trader or handle. Not investment advice.",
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
			const data = await traderData();
			if (!data) return unavailable();
			const posts = filterPosts(allPosts(data), { trader: handle, source });
			const trader = tradersFrom(posts, data.x.profiles)[0];
			const window = coverage(data);
			if (!trader)
				return {
					content: [
						{
							type: "text",
							text: `Tradely has no posts from ${handle} between ${window.from.slice(0, 10)} and ${window.to.slice(0, 10)}. Try list_traders to see who it tracks.`,
						},
					],
				};
			return {
				content: [
					{
						type: "text",
						text: [
							traderLine(trader),
							"Recent posts:",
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

const handler = createMcpHandler(createTradelyMcpServer);

export function handleMcpRequest(request: Request) {
	return handler.fetch(request);
}
