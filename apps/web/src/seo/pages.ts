import { blogPosts, getBlogPost } from "@/content/blog";
import { getLesson, tradingFlowCourse } from "@/content/course";
import { getGuide, guides } from "@/content/guides";
import {
	TOOL_CATEGORIES,
	type Tool,
	type ToolListing,
	toolCategoryIds,
} from "@/domain/tools";
import { MIN_TRADER_POSTS } from "@/features/options-traders/trader-list-model";
import { getLocalizedCourse } from "@/i18n/course";
import { DEFAULT_LOCALE, type Locale } from "@/i18n/messages";
import { guideShareCards, shareCards } from "./share-cards";
import { canonicalUrl, SITE_NAME, SITE_ORIGIN } from "./site";

export type SeoPage = {
	path: string;
	title: string;
	description: string;
	index: boolean;
	sitemap: boolean;
	updated?: string;
	article?: boolean;
	/** The link-preview card, 1200×630; a page without one shows the site's. */
	image?: string;
};

const staticPages: SeoPage[] = [
	{
		path: "/changelog",
		title: "Changelog | Tradely",
		description:
			"What’s new in Tradely: lesson updates, animated diagrams and improvements to the way you learn options research.",
		index: true,
		sitemap: true,
	},
	{
		path: "/learn",
		title: "Learn Options Trading for Free | Tradely",
		description:
			"A free, visual path from your first stock quote to choosing, sizing and exiting an options trade. Animated lessons and worked examples. No experience needed.",
		index: true,
		sitemap: true,
	},
	{
		path: "/guides",
		title: "Options Guides with Interactive Examples | Tradely",
		description:
			"Free options guides: choosing a strike and expiry, how many contracts to buy, covered calls vs cash-secured puts, gamma exposure, open interest and IV crush.",
		index: true,
		sitemap: true,
	},
	{
		path: "/blog",
		title: "Blog: News and Notes from Tradely | Tradely",
		description:
			"News from Tradely, the free visual options course: new ways to learn, such as playing Tradely lessons inside Claude, and the thinking behind them.",
		index: true,
		sitemap: true,
	},
	{
		path: "/",
		title: "Options Traders on X, YouTube and Reddit | Tradely",
		description:
			"Who is posting about options this week on X, YouTube and Reddit, ranked by reach within each source, with the tickers they name and their latest posts. Free, and not investment advice.",
		index: true,
		sitemap: true,
		image: "/brand/share/options-traders.png",
	},
	{
		path: "/options-traders/x",
		title: "What Options Traders Are Saying Today | Tradely",
		description:
			"The latest posts from options traders on X: technicals, fundamentals and options flow, by ticker and kind of trade, each linked to the original. Free, and not investment advice.",
		index: true,
		sitemap: true,
		image: "/brand/share/options-traders.png",
	},
	{
		path: "/options-traders/traders",
		title: "Options Traders on X, by Most-Viewed Post | Tradely",
		description: `Options traders with at least ${MIN_TRADER_POSTS} options posts on X in the last 21 days, ranked by their most-viewed one, with their top tickers and kinds of trade. Views measure attention, not accuracy.`,
		index: true,
		sitemap: true,
		image: "/brand/share/options-traders.png",
	},
	{
		// Stays out of search until it has posts and Reddit's data terms have been read.
		path: "/options-traders/reddit",
		title: "Reddit Trading Posts Worth Checking | Tradely",
		description:
			"Recent Reddit posts on technicals, fundamentals and options flow, each checked against its own link.",
		index: false,
		sitemap: false,
	},
	{
		// Stays out of search until it has a few weeks of videos and YouTube's terms have been read.
		path: "/options-traders/youtube",
		title: "YouTube Options Videos Worth Checking | Tradely",
		description:
			"Recent YouTube videos on technicals, fundamentals and options flow, each checked against its own link.",
		index: false,
		sitemap: false,
	},
	{
		path: "/tools",
		title: "AI Stock and Options Tools: Data, MCP, Prices | Tradely",
		description:
			"Compare AI, data and research tools for US stocks and options: which cover options, which have an API or MCP server, how fresh the data is, and what they cost.",
		index: true,
		sitemap: true,
	},
	...toolCategoryIds.map((id) => ({
		path: `/tools/category/${id}`,
		title: `${TOOL_CATEGORIES[id].title} | Tradely`,
		description: `${TOOL_CATEGORIES[id].description} Compare options coverage, data timing, API and MCP access, and price.`,
		index: true,
		sitemap: true,
	})),
	{
		path: "/tools/submit",
		title: "Submit a Stock or Options Tool | Tradely",
		description:
			"Suggest an AI, data or research tool for US stocks and options. Listing is free and each one is checked by hand.",
		index: true,
		sitemap: true,
	},
	{
		path: "/tools/review",
		title: "Review Tools | Tradely",
		description: "Review submitted tools.",
		index: false,
		sitemap: false,
	},
	{
		path: "/courses/tradingflow-foundations",
		title: "Free Options Trading Course for Beginners | Tradely",
		description:
			"Learn how options work, what moves their price, and how to choose, size and exit a first trade. Free visual lessons. No experience needed.",
		index: true,
		sitemap: true,
	},
	{
		path: "/connector",
		title: "Tradely MCP Server for Claude: Options Trader Data | Tradely",
		description:
			"Add Tradely to Claude or Claude Code and ask what options traders on X and Reddit are saying, by ticker and by trader. 50 free credits a month. Options lessons included.",
		index: true,
		sitemap: true,
	},
	{
		path: "/pricing",
		title: "Pricing: Trader Data in Claude, 50 Free Credits | Tradely",
		description:
			"Ask Claude what options traders are saying. Get 50 free credits a month; Pro is $19 a month for 2,000. Lessons and the site stay free.",
		index: true,
		sitemap: true,
	},
	{
		path: "/privacy",
		title: "Privacy Policy | Tradely",
		description:
			"How Tradely handles account, billing and analytics information.",
		index: true,
		sitemap: false,
	},
	{
		path: "/terms",
		title: "Terms of Service | Tradely",
		description:
			"Terms for using Tradely courses, educational content and learning services.",
		index: true,
		sitemap: false,
	},
	{
		path: "/cookies",
		title: "Cookie Policy | Tradely",
		description:
			"Learn about Tradely cookies, analytics consent and privacy choices.",
		index: true,
		sitemap: false,
	},
	{
		path: "/risk-disclosure",
		title: "Risk Disclosure | Tradely",
		description:
			"Understand the educational scope of Tradely and the risks associated with options trading.",
		index: true,
		sitemap: false,
	},
	{
		path: "/auth/sign-in",
		title: "Sign In | Tradely",
		description: "Sign in to your Tradely learning account.",
		index: false,
		sitemap: false,
	},
	{
		path: "/connect/approve",
		title: "Connect Your Assistant | Tradely",
		description: "Let an AI assistant use your Tradely account.",
		index: false,
		sitemap: false,
	},
	{
		path: "/house",
		title: "8311 Kirkland — House explorer | Tradely",
		description: "Interactive house explorer.",
		index: false,
		sitemap: false,
	},
];

const chineseStaticMetadata: Record<
	string,
	Pick<SeoPage, "title" | "description">
> = {
	"/": {
		title: "X、YouTube 与 Reddit 上的期权交易者 | Tradely",
		description:
			"本周谁在 X、YouTube 和 Reddit 上谈论期权：按各平台内的影响力排名，附他们提到的股票代码和最新内容。免费，不构成投资建议。",
	},
	"/options-traders/x": {
		title: "期权交易者今天在说什么 | Tradely",
		description:
			"X 上期权交易者的最新帖子：技术面、基本面与期权流，可按股票代码和交易类型查看，并附原帖链接。免费，不构成投资建议。",
	},
	"/learn": {
		title: "免费学习期权交易 | Tradely",
		description:
			"从第一个股票报价开始，一步步学会期权如何运作、什么推动价格，以及如何为一笔交易选择合约、决定张数并计划离场。动画课程与完整示例，无需任何经验。",
	},
	"/tools": {
		title: "美股与期权 AI 工具导航 | Tradely",
		description:
			"对比美股和期权的 AI 分析、数据与研究工具：是否覆盖期权、有没有 API 或 MCP、数据是否实时，以及价格。",
	},
	"/tools/category/ai-analysis": {
		title: "AI 股票分析工具 | Tradely",
		description: "对比美股 AI 研究助手、股票评分、扫描与选股工具。",
	},
	"/tools/category/options-data": {
		title: "期权流与 Gamma 敞口工具 | Tradely",
		description: "对比期权流、异常成交、Gamma 敞口与期权筛选工具。",
	},
	"/tools/category/data-api": {
		title: "美股与期权数据 API、MCP 服务 | Tradely",
		description:
			"对比可用代码调用或连接到 AI 助手的价格、期权、基本面与另类数据服务。",
	},
	"/tools/category/backtesting": {
		title: "美股与期权回测工具 | Tradely",
		description: "对比用历史数据测试并自动执行股票和期权策略的工具。",
	},
	"/tools/category/journals": {
		title: "股票与期权交易日志工具 | Tradely",
		description: "对比记录、标记和复盘自己交易的工具。",
	},
	"/tools/submit": {
		title: "提交美股或期权工具 | Tradely",
		description:
			"推荐一个美股或期权的 AI、数据或研究工具。收录免费，每个都由人工审核。",
	},
	"/tools/review": {
		title: "审核工具 | Tradely",
		description: "审核提交的工具。",
	},
	"/changelog": {
		title: "更新日志 | Tradely",
		description: "查看 Tradely 课程、动画图解与期权研究学习体验的最新改进。",
	},
	"/courses/tradingflow-foundations": {
		title: "免费期权交易入门课程 | Tradely",
		description:
			"学习期权如何运作、什么推动价格，以及如何为第一笔交易选择合约、决定张数并计划离场。免费视觉化课程，无需任何经验。",
	},
	"/connector": {
		title: "在 Claude 中查询期权交易者数据 | Tradely",
		description:
			"把 Tradely 添加到 Claude 或 Claude Code，按股票代码或交易者查询 X 和 Reddit 上期权交易者的观点。每月 50 个免费额度，并包含期权课程。",
	},
	"/pricing": {
		title: "价格：在 Claude 中查询交易者数据 | Tradely",
		description:
			"让 Claude 告诉你期权交易者在说什么。每月 50 个免费额度；Pro 版每月 $19，含 2,000 个额度。课程和网站始终免费。",
	},
	"/privacy": {
		title: "隐私政策 | Tradely",
		description: "了解 Tradely 如何处理账户、账单与分析数据。",
	},
	"/terms": {
		title: "服务条款 | Tradely",
		description: "使用 Tradely 课程、教育内容与学习服务的条款。",
	},
	"/cookies": {
		title: "Cookie 政策 | Tradely",
		description: "了解 Tradely 的 Cookie、分析授权与隐私选择。",
	},
	"/risk-disclosure": {
		title: "风险披露 | Tradely",
		description: "了解 Tradely 的教育范围以及期权交易相关风险。",
	},
	"/connect/approve": {
		title: "连接你的助手 | Tradely",
		description: "允许 AI 助手使用你的 Tradely 账户。",
	},
	"/auth/sign-in": {
		title: "登录 | Tradely",
		description: "登录你的 Tradely 学习账户。",
	},
};

export function seoPage(path: string): SeoPage | undefined {
	const normalized = path.replace(/\/+$/, "") || "/";
	const fixed = staticPages.find((page) => page.path === normalized);
	if (fixed) return fixed;
	if (normalized.startsWith("/guides/")) {
		const guide = getGuide(normalized.slice("/guides/".length));
		if (guide)
			return {
				path: normalized,
				title: `${guide.title} | Tradely`,
				description: guide.description,
				index: true,
				sitemap: true,
				updated: guide.updated,
				article: true,
				image: guideShareCards.has(guide.slug)
					? `/brand/share/guides/${guide.slug}.png`
					: undefined,
			};
	}
	if (normalized.startsWith("/blog/")) {
		const post = getBlogPost(normalized.slice("/blog/".length));
		if (post)
			return {
				path: normalized,
				title: `${post.title} | Tradely`,
				description: post.description,
				index: true,
				sitemap: true,
				updated: post.updated ?? post.published,
				article: true,
				image: post.image.src,
			};
	}
	if (normalized.startsWith("/tickers/")) {
		const symbol = normalized.slice("/tickers/".length);
		if (/^[A-Z0-9.]{1,10}$/.test(symbol))
			return {
				path: normalized,
				title: `$${symbol}: What Options Traders Are Saying | Tradely`,
				description: `What options traders on X and Reddit are posting about $${symbol}: their bullish and bearish calls, its share of the conversation, and the posts behind it, each linked to the original. Not investment advice.`,
				index: true,
				// Listed in the sitemap from the stored read, only while it has enough posts.
				sitemap: false,
				image: "/brand/share/options-traders.png",
			};
	}
	if (normalized.startsWith("/learn/")) {
		const lesson = getLesson(normalized.slice("/learn/".length));
		if (lesson)
			return {
				path: normalized,
				title: `${lesson.title} | Tradely`,
				description: lesson.summary,
				index: true,
				sitemap: true,
				image: shareCards.has(lesson.slug)
					? `/brand/share/${lesson.slug}.png`
					: undefined,
			};
	}
	return undefined;
}

export const notFoundTitle = (locale: Locale) =>
	locale === "zh" ? "页面未找到 | Tradely" : "Page Not Found | Tradely";

/**
 * Nothing for a path that isn't listed here. That doesn't mean the page is missing: a tool's page,
 * for one, gets its title from data that only its route has.
 */
export function localizedPageMetadata(
	path: string,
	locale: Locale,
): Pick<SeoPage, "title" | "description"> | undefined {
	const page = seoPage(path);
	if (!page) return undefined;
	if (locale === "en") return page;
	const normalized = path.replace(/\/+$/, "") || "/";
	const fixed = chineseStaticMetadata[normalized];
	if (fixed) return fixed;
	if (normalized.startsWith("/learn/")) {
		const lesson = getLocalizedCourse("zh").lessons.find(
			(item) => item.slug === normalized.slice("/learn/".length),
		);
		if (lesson)
			return {
				title: `${lesson.title} | Tradely`,
				description: lesson.summary,
			};
	}
	return page;
}

/** A page's head with search engines asked not to index it, for a page with nothing to show yet. */
export function withNoindex<Head extends { meta: object[] }>(head: Head): Head {
	return {
		...head,
		meta: head.meta.map((tag) =>
			"name" in tag && tag.name === "robots"
				? { name: "robots", content: "noindex, follow" }
				: tag,
		),
	};
}

/**
 * A route's `head`, in the language the root route resolved for this request. Pass the
 * `matches` the route's `head` receives; the root match comes first.
 */
export function pageHead(
	path: string,
	matches?: readonly { loaderData?: unknown }[],
) {
	const locale =
		(matches?.[0]?.loaderData as { locale?: Locale } | undefined)?.locale ??
		DEFAULT_LOCALE;
	const page = seoPage(path);
	const metadata = localizedPageMetadata(path, locale);
	if (!page || !metadata)
		return {
			meta: [
				{ title: notFoundTitle(locale) },
				{ name: "robots", content: "noindex, follow" },
			],
			links: [],
		};
	return headOf(page, metadata.title, metadata.description);
}

/** A tool's own page. Its facts come from the server, so they are not in `seoPage`. */
export const toolPageHead = (tool: Tool) =>
	headOf(
		{ path: `/tools/${tool.slug}`, index: true },
		`${tool.name}: Price, Data and API | Tradely`,
		`${tool.summary} Price: ${tool.price}. Options coverage, data timing, API and MCP access, checked ${tool.checked}.`,
	);

function headOf(
	page: Pick<SeoPage, "path" | "index" | "image" | "article">,
	title: string,
	description: string,
) {
	const index = page.index && import.meta.env.VITE_DEPLOYMENT_ENV !== "preview";
	const url = canonicalUrl(page.path);
	const image = canonicalUrl(page.image ?? "/brand/share/tradely.png");
	return {
		meta: [
			{ title },
			{ name: "description", content: description },
			{ name: "robots", content: index ? "index, follow" : "noindex, follow" },
			{ property: "og:site_name", content: SITE_NAME },
			{ property: "og:type", content: page.article ? "article" : "website" },
			{ property: "og:title", content: title },
			{ property: "og:description", content: description },
			{ property: "og:url", content: url },
			{ property: "og:image", content: image },
			{ property: "og:image:width", content: "1200" },
			{ property: "og:image:height", content: "630" },
			{ property: "og:image:alt", content: title },
			{ name: "twitter:card", content: "summary_large_image" },
			{ name: "twitter:title", content: title },
			{ name: "twitter:description", content: description },
			{ name: "twitter:image", content: image },
		],
		links: [{ rel: "canonical", href: url }],
	};
}

export function indexablePages(): SeoPage[] {
	return [
		...staticPages,
		...guides.map((guide) => seoPage(`/guides/${guide.slug}`)),
		...blogPosts.map((post) => seoPage(`/blog/${post.slug}`)),
		...tradingFlowCourse.lessons.map((lesson) =>
			seoPage(`/learn/${lesson.slug}`),
		),
	].filter((page): page is SeoPage => Boolean(page?.index && page.sitemap));
}

const escapeXml = (value: string) =>
	value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");

/**
 * `updated` adds dates known only on the server, such as a page's last data sync, by path; `leaveOut`
 * drops pages that are noindex for now, such as the trader page while it lists no one.
 */
export function sitemapXml(
	updated: Record<string, string> = {},
	leaveOut: readonly string[] = [],
	/** Pages that come from data, such as ticker pages, with their own date. */
	extra: readonly { path: string; updated?: string }[] = [],
): string {
	const pages = [
		...indexablePages().filter((page) => !leaveOut.includes(page.path)),
		...extra,
	];
	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages
		.map((page) => {
			const lastmod = updated[page.path] ?? page.updated;
			return `  <url><loc>${escapeXml(canonicalUrl(page.path))}</loc>${lastmod ? `<lastmod>${escapeXml(lastmod)}</lastmod>` : ""}</url>`;
		})
		.join("\n")}\n</urlset>\n`;
}

const plainTitle = (page: SeoPage) => page.title.replace(/ \| Tradely$/, "");
const llmsLink = (page: SeoPage, note = "") =>
	`- [${plainTitle(page)}](${canonicalUrl(page.path)}): ${page.description}${note}`;

/**
 * A plain map of the indexable site for AI assistants (llmstxt.org), from the same page list as the
 * sitemap, and leaving out the same pages.
 */
export function llmsTxt(
	leaveOut: readonly string[] = [],
	tools: readonly ToolListing[] = [],
): string {
	const pages = indexablePages().filter(
		(page) => !leaveOut.includes(page.path),
	);
	const section = (test: (path: string) => boolean) =>
		pages.filter((page) => test(page.path));
	const start = section(
		(path) => path === "/learn" || path.startsWith("/courses/"),
	);
	const directory = section((path) => path === "/");
	const xFeed = section((path) => path === "/options-traders/x");
	const traderList = section((path) => path === "/options-traders/traders");
	const guidePages = section((path) => path.startsWith("/guides"));
	const lessons = section((path) => path.startsWith("/learn/"));
	const blog = section((path) => path.startsWith("/blog"));
	const toolPages = section((path) => path.startsWith("/tools"));
	const other = pages.filter(
		(page) =>
			![
				...start,
				...directory,
				...xFeed,
				...traderList,
				...guidePages,
				...lessons,
				...blog,
				...toolPages,
			].includes(page),
	);
	return [
		"# Tradely",
		"",
		"> Tradely (www.tradely.ai) shows what options traders on X, YouTube and Reddit are saying, by ticker and by trader, with links to the original posts. It also has a free visual options course and interactive guides. It is not financial advice.",
		"",
		"## Options traders",
		...directory.map((page) =>
			llmsLink(
				page,
				" Reach is views on X and YouTube and upvotes on Reddit, so it is compared only within one source; it measures attention, not accuracy, and listing is not an endorsement.",
			),
		),
		...xFeed.map((page) =>
			llmsLink(
				page,
				" Newest first; views measure attention, not trading returns, and listing is not an endorsement.",
			),
		),
		...traderList.map((page) =>
			llmsLink(
				page,
				" Counted from the same posts, Options Flow only; listing is not an endorsement.",
			),
		),
		"",
		"## Stock and options tools",
		...toolPages.map((page) => llmsLink(page)),
		...tools.map(
			(tool) =>
				`- [${tool.name}](${canonicalUrl(`/tools/${tool.slug}`)}): ${tool.summary} Price: ${tool.price}.`,
		),
		"",
		"## Learn options",
		...start.map((page) => llmsLink(page)),
		"",
		"## Guides",
		...guidePages.map((page) => llmsLink(page)),
		"",
		"## Lessons",
		...lessons.map((page) => llmsLink(page)),
		"",
		"## Blog",
		...blog.map((page) => llmsLink(page)),
		"",
		"## Optional",
		...other.map((page) => llmsLink(page)),
		"",
	].join("\n");
}

export function robotsTxt(): string {
	return `User-agent: *\nDisallow:\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`;
}
