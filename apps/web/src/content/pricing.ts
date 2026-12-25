import { dollars, MCP_PLANS } from "@/domain/mcp-plans";
import type { Locale } from "@/i18n/messages";

const free = MCP_PLANS.freeCredits;
const monthly = MCP_PLANS.proMonthlyCredits.toLocaleString("en-US");
const month = dollars(MCP_PLANS.prices.month.unitAmount);
const year = dollars(MCP_PLANS.prices.year.unitAmount);
const yearPerMonth = dollars(Math.round(MCP_PLANS.prices.year.unitAmount / 12));

type PricingContent = {
	eyebrow: string;
	title: string;
	intro: string;
	interval: { label: string; month: string; year: string; saving: string };
	free: {
		name: string;
		price: string;
		unit: string;
		summary: string;
		features: string[];
	};
	pro: {
		name: string;
		unitMonth: string;
		unitYear: string;
		yearNote: string;
		summary: string;
		features: string[];
	};
	compareTitle: string;
	compare: {
		caption: string;
		columns: [string, string, string];
		rows: [string, string, string][];
	};
	faqTitle: string;
	faq: { question: string; answer: string }[];
};

/** The pricing page's words. Every number comes from `domain/mcp-plans.ts`. */
const pages: Record<Locale, PricingContent> = {
	en: {
		eyebrow: "Pricing",
		title: "Ask your assistant what options traders are saying.",
		intro: `Connect Tradely to Claude or Claude Code and ask about any ticker or trader. Every account gets ${free} free credits a month. Reading the site and every lesson stays free.`,
		interval: {
			label: "Billing period",
			month: "Monthly",
			year: "Yearly",
			saving: "2 months free",
		},
		free: {
			name: "Free",
			price: "$0",
			unit: "no card needed",
			summary: "Try trader data in your own assistant.",
			features: [
				`${free} credits every month`,
				"Every trader-data tool",
				"Up to 90 days of posts",
				"The daily preview and all lessons, without credits",
			],
		},
		pro: {
			name: "Pro",
			unitMonth: "per month",
			unitYear: "per year",
			yearNote: `${yearPerMonth} a month, billed once a year`,
			summary: "For checking the market with your assistant every day.",
			features: [
				`${monthly} credits every month`,
				"Every trader-data tool",
				"Up to 90 days of posts",
				"Cancel any time",
			],
		},
		compareTitle: "What uses credits",
		compare: {
			caption: "Credits used by each request",
			columns: ["You ask", "Tool", "Credits"],
			rows: [
				["What are traders discussing today?", "get_daily_preview", "0"],
				["What are traders saying about NVDA?", "get_ticker_sentiment", "1"],
				["Show bearish SPY posts this week", "get_trader_posts", "1"],
				["Who posts most about options flow?", "list_traders", "1"],
				["What has this trader posted lately?", "get_trader", "1"],
				["Teach me delta", "show_lesson, list_lessons", "0"],
				["How many credits do I have?", "show_plans", "0"],
			],
		},
		faqTitle: "Questions",
		faq: [
			{
				question: "What is a credit?",
				answer: `One answered request for trader data. Your assistant may make two or three requests for one question, for example the sentiment on a ticker and then the posts behind it. A long post search comes in pages, and its further pages use no extra credit up to ${MCP_PLANS.postsPerCredit} posts. A request that fails or finds nothing uses no credit.`,
			},
			{
				question: `How do I get the ${free} free credits?`,
				answer:
					"Connect Tradely to your assistant and sign in with Google or an email code. The credits are there once you do. You don't need a card. The count starts again on the first of each month (UTC), and unused credits don't carry over.",
			},
			{
				question: "What happens when they run out?",
				answer:
					"Your assistant says so and shows the plans. Free credits start again on the first of the next month (UTC), or you can get Pro to continue now. Nothing is charged by itself: Pro starts only if you buy it here. Lessons keep working, and you can still read the posts on this site.",
			},
			{
				question: "How much does Pro cost?",
				answer: `${month} a month, or ${year} a year. Both include ${monthly} credits each month. The count starts again on the first of the month (UTC), and unused Pro credits don't carry over. The ${free} free credits stay yours each month and are used after them.`,
			},
			{
				question: "Which assistants does it work with?",
				answer:
					"Claude on the web and Claude Code. Other assistants that support MCP with sign-in can use the same address, but we haven't tested each one.",
			},
			{
				question: "What data do I get?",
				answer:
					"Public posts by options traders on X and Reddit: a short excerpt, a link to the original, the tickers, the topic and, for X, whether the post reads as bullish or bearish. You also get counts by ticker and by trader. Posts are traders' opinions, not investment advice.",
			},
			{
				question: "How do I cancel?",
				answer:
					"Sign in on this page and choose Manage billing. Pro stays active until the end of the period you paid for.",
			},
		],
	},
	zh: {
		eyebrow: "价格",
		title: "让你的助手告诉你期权交易者在说什么。",
		intro: `把 Tradely 连接到 Claude 或 Claude Code，就能询问任意股票代码或交易者。每个账户每月有 ${free} 个免费额度。浏览网站和全部课程始终免费。`,
		interval: {
			label: "付费周期",
			month: "按月",
			year: "按年",
			saving: "省 2 个月",
		},
		free: {
			name: "免费版",
			price: "$0",
			unit: "无需银行卡",
			summary: "在你自己的助手里试用交易者数据。",
			features: [
				`每月 ${free} 个额度`,
				"全部交易者数据工具",
				"最长 90 天的帖子",
				"每日预览和全部课程，不消耗额度",
			],
		},
		pro: {
			name: "Pro 版",
			unitMonth: "每月",
			unitYear: "每年",
			yearNote: `折合每月 ${yearPerMonth}，每年付费一次`,
			summary: "适合每天用助手查看市场的人。",
			features: [
				`每月 ${monthly} 个额度`,
				"全部交易者数据工具",
				"最长 90 天的帖子",
				"随时取消",
			],
		},
		compareTitle: "哪些请求会消耗额度",
		compare: {
			caption: "每类请求消耗的额度",
			columns: ["你的提问", "工具", "额度"],
			rows: [
				["今天交易者在讨论什么？", "get_daily_preview", "0"],
				["交易者怎么看 NVDA？", "get_ticker_sentiment", "1"],
				["看看本周看空 SPY 的帖子", "get_trader_posts", "1"],
				["谁发的期权流帖子最多？", "list_traders", "1"],
				["这位交易者最近发了什么？", "get_trader", "1"],
				["教我 Delta", "show_lesson, list_lessons", "0"],
				["我还剩多少额度？", "show_plans", "0"],
			],
		},
		faqTitle: "常见问题",
		faq: [
			{
				question: "什么是额度？",
				answer: `一个额度对应一次有结果的交易者数据请求。回答一个问题时，助手可能会请求两三次，例如先查某只股票的情绪，再查背后的帖子。帖子较多时会分页，同一次搜索的后续页面不再消耗额度，最多 ${MCP_PLANS.postsPerCredit} 条帖子。请求失败或没有找到内容时，不消耗额度。`,
			},
			{
				question: `怎样获得 ${free} 个免费额度？`,
				answer:
					"把 Tradely 连接到你的助手，并用 Google 或邮箱验证码登录。登录后额度即可使用，无需银行卡。额度在每月 1 日（UTC）重新计算，未用完的不会累积。",
			},
			{
				question: "额度用完后会怎样？",
				answer:
					"助手会告诉你，并显示方案。免费额度在下个月 1 日（UTC）重新计算；如果想马上继续，可以购买 Pro 版。我们不会自动扣费：只有你在这里购买后，Pro 版才会开始。课程仍可使用，你也可以继续在本站阅读帖子。",
			},
			{
				question: "Pro 版多少钱？",
				answer: `每月 ${month}，或每年 ${year}，两种方式每月都有 ${monthly} 个额度。额度在每月 1 日（UTC）重新计算，未用完的 Pro 额度不会累积。每月 ${free} 个免费额度仍然保留，在 Pro 额度之后使用。`,
			},
			{
				question: "支持哪些助手？",
				answer:
					"支持网页版 Claude 和 Claude Code。其他支持 MCP 登录的助手也可以使用同一地址，但我们没有逐一测试。",
			},
			{
				question: "我会得到什么数据？",
				answer:
					"期权交易者在 X 和 Reddit 上的公开帖子：简短摘录、原帖链接、股票代码、主题，X 帖子还有看多或看空的判断；以及按股票和按交易者的统计。帖子是交易者的个人观点，不构成投资建议。",
			},
			{
				question: "怎样取消？",
				answer:
					"在本页登录并选择“管理账单”。已付费的周期结束前，Pro 版仍然有效。",
			},
		],
	},
};

export const getPricingPage = (locale: Locale) => pages[locale];
