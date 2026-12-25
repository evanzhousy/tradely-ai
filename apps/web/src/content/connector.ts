import type { Locale } from "@/i18n/messages";

/** The public setup page for Tradely's MCP connector (src/server/mcp.server.ts). */
export const CONNECTOR_URL = "https://www.tradely.ai/mcp";
export const SUPPORT_EMAIL = "support@tradely.ai";
/** Tradely's listing in Claude's connector directory (Community, published 2026-12-06). */
export const CLAUDE_DIRECTORY_URL =
	"https://claude.ai/directory/connectors/tradely";

export type ConnectorSection = {
	heading: string;
	paragraphs?: string[];
	bullets?: string[];
	/** A command or address shown as code, to copy. */
	code?: string;
	/** A site path, or a full https:// address that opens in a new tab. */
	link?: { href: string; label: string };
};

export type ConnectorPage = {
	eyebrow: string;
	title: string;
	intro: string;
	addressLabel: string;
	sections: ConnectorSection[];
};

const pages: Record<Locale, ConnectorPage> = {
	en: {
		eyebrow: "AI assistants",
		title: "Tradely in Claude and ChatGPT",
		intro:
			"Tradely's connector lets Claude, ChatGPT and other assistants that support MCP answer what options traders on X and Reddit are saying, by ticker and by trader, with links to the original posts. Every account gets 50 free credits a month. It can also play Tradely's free options lessons in the conversation. It is read-only.",
		addressLabel: "Connector address",
		sections: [
			{
				heading: "Add it to Claude",
				paragraphs: [
					"Tradely is in Claude's connector directory. Open its listing and choose Connect, then sign in to Tradely with Google or an email code and allow access. If you connected before December 24, 2026 without signing in, connect Tradely again.",
					"In a chat, open the + menu in the message box and check that Tradely is on under Connectors. Then ask what traders are saying about a ticker, or about an options concept.",
				],
				link: {
					href: CLAUDE_DIRECTORY_URL,
					label: "Open Tradely in the Claude directory",
				},
			},
			{
				heading: "Add it by address",
				paragraphs: [
					"In Claude, you can also open Settings, then Connectors, choose Add custom connector, name it Tradely and enter the address below. Custom connectors depend on your Claude plan.",
					"In ChatGPT, turn on developer mode in the Apps settings, then create a connector with the address below and OAuth sign-in.",
				],
				code: CONNECTOR_URL,
			},
			{
				heading: "Add it to Claude Code",
				paragraphs: [
					"Add it from the terminal with the command below. Then start Claude Code, type /mcp, choose tradely and authenticate: your browser opens so you can sign in and allow it.",
					"Coding tools show a lesson's title, summary and link instead of the film.",
				],
				code: `claude mcp add --transport http tradely ${CONNECTOR_URL}`,
			},
			{
				heading: "Credits and price",
				paragraphs: [
					"Each answered request for trader data uses one credit, and further pages of the same post search are included, up to 500 posts. Every account gets 50 free credits a month, with no card. For more, Tradely Pro is $19 a month or $190 a year for 2,000 credits a month. The daily preview, lessons, and requests that fail or find nothing use none.",
				],
				link: { href: "/pricing", label: "See the plans" },
			},
			{
				heading: "Lessons it can play",
				bullets: [
					"Options: what a call and a put give you, and what the premium pays for",
					"Premium, payoff and profit, for the buyer and the writer",
					"Delta: how an option's price moves with the stock",
					"Gamma exposure (GEX): building a snapshot from stated assumptions",
					"Implied and realized volatility: forward and backward views",
				],
				paragraphs: [
					"For every other lesson in the course, the assistant gets its title, a one-line summary and its link on tradely.ai.",
				],
			},
			{
				heading: "Tools",
				bullets: [
					"get_daily_preview (read-only): the three tickers most traders posted about in the latest day, each with one linked post. Uses no credits.",
					"get_trader_posts (read-only): recent options-trader posts from X and Reddit, filtered by ticker, topic, bias, platform, trader, language, and start and end time, by latest or most viewed. Each has a short excerpt that keeps key figures and a link to the original. A long search continues page by page.",
					"get_ticker_sentiment (read-only): how many traders mention a ticker, the bullish, bearish, neutral and mixed counts, its mindshare and the most-engaged posts.",
					"list_traders (read-only): the options traders Tradely tracks, by posts, views or latest, with the tickers they post about most.",
					"get_trader (read-only): one trader's summary and recent posts.",
					"list_lessons (read-only): every lesson in the course, in order, with its summary and link, in English or Chinese.",
					"show_lesson (read-only): plays one of the five lessons above in the conversation. Assistants that can't show it get the lesson's title, summary and link.",
					"show_plans (read-only): your remaining credits and Tradely's plans.",
				],
			},
			{
				heading: "Things to ask",
				bullets: [
					"What are options traders saying about NVDA today?",
					"Show me every options-flow post in English from yesterday.",
					"Which options traders are bearish on SPY this week?",
					"Who are the most active options-flow traders on X?",
					"Explain calls vs puts with the Tradely lesson.",
					"Show me how premium, payoff and profit work.",
					"What is delta? Show me the lesson.",
					"Teach me gamma exposure (GEX).",
					"What's the difference between implied and realized volatility?",
				],
			},
			{
				heading: "Privacy and limits",
				paragraphs: [
					"The connector receives only what the assistant asks for: a lesson, a ticker, a trader handle or filters, and a language if given. It never receives your conversation. Tradely keeps a count of the credits your account has used, not what you asked. Posts are traders' public opinions and lessons are educational; neither is investment advice.",
				],
				link: { href: "/privacy", label: "Read the privacy policy" },
			},
			{
				heading: "Support",
				paragraphs: [
					`Questions or problems with the connector: ${SUPPORT_EMAIL}.`,
				],
			},
		],
	},
	zh: {
		eyebrow: "AI 助手",
		title: "在 Claude 和 ChatGPT 中使用 Tradely",
		intro:
			"通过 Tradely 连接器，Claude、ChatGPT 以及其他支持 MCP 的助手可以按股票代码或交易者，回答 X 和 Reddit 上的期权交易者在说什么，并附原帖链接；每个账户每月有 50 个免费额度。也可以在对话中播放 Tradely 的免费期权课程。连接器只读。",
		addressLabel: "连接器地址",
		sections: [
			{
				heading: "添加到 Claude",
				paragraphs: [
					"Tradely 已收录在 Claude 的连接器目录中。打开它的目录页并点击“Connect”（连接），然后用 Google 或邮箱验证码登录 Tradely 并允许访问。如果你在 2026 年 12 月 24 日之前未登录就已连接，请重新连接 Tradely。",
					"在对话中，打开输入框的“+”菜单，在“Connectors”（连接器）下确认 Tradely 已开启，然后问问交易者对某只股票怎么看，或提问期权概念。",
				],
				link: {
					href: CLAUDE_DIRECTORY_URL,
					label: "在 Claude 目录中打开 Tradely",
				},
			},
			{
				heading: "通过地址添加",
				paragraphs: [
					"在 Claude 中，也可以打开“设置”，进入“连接器”，选择“添加自定义连接器”，命名为 Tradely 并填入下方地址。能否添加自定义连接器取决于你的 Claude 套餐。",
					"在 ChatGPT 中，于 Apps 设置里开启开发者模式，然后用下方地址创建连接器，认证方式选择 OAuth。",
				],
				code: CONNECTOR_URL,
			},
			{
				heading: "添加到 Claude Code",
				paragraphs: [
					"在终端中运行下面的命令添加。然后启动 Claude Code，输入 /mcp，选择 tradely 并进行认证：浏览器会打开，供你登录并允许连接。",
					"编程工具会显示课程标题、简介和链接，而不是动画。",
				],
				code: `claude mcp add --transport http tradely ${CONNECTOR_URL}`,
			},
			{
				heading: "额度与价格",
				paragraphs: [
					"每次有结果的交易者数据请求消耗一个额度，同一次帖子搜索的后续页面包含在内，最多 500 条帖子。每个账户每月有 50 个免费额度，无需银行卡。需要更多时可购买 Tradely Pro：每月 $19 或每年 $190，每月 2,000 个额度。每日预览、课程，以及失败或没有找到内容的请求，都不消耗额度。",
				],
				link: { href: "/pricing", label: "查看方案" },
			},
			{
				heading: "可播放的课程",
				bullets: [
					"期权：看涨与看跌赋予的权利，以及权利金买到了什么",
					"权利金、到期价值与盈亏：买方与卖方两边",
					"Delta：期权价格如何随股价变动",
					"Gamma 敞口（GEX）：在明确假设下建立快照",
					"隐含波动率与已实现波动率：向前看与向后看",
				],
				paragraphs: [
					"对于课程中的其他课，助手会获得课程标题、一句话简介和 tradely.ai 上的链接。",
				],
			},
			{
				heading: "工具",
				bullets: [
					"get_daily_preview（只读）：最近一天最多交易者讨论的三个代码，各附一条原帖链接。不消耗额度。",
					"get_trader_posts（只读）：X 和 Reddit 上期权交易者的近期帖子，可按代码、主题、观点、平台、交易者、语言和起止时间筛选，按最新或浏览量排序，附保留关键数字的简短摘录和原帖链接。结果较多时可逐页继续。",
					"get_ticker_sentiment（只读）：提及某代码的交易者数量、看多、看空、中性与混合的数量、关注度份额及互动最多的帖子。",
					"list_traders（只读）：Tradely 跟踪的期权交易者，可按帖子数、浏览量或最新排序，并列出他们最常提到的代码。",
					"get_trader（只读）：单个交易者的概况和近期帖子。",
					"list_lessons（只读）：按顺序列出全部课程及其简介和链接，可选英文或中文。",
					"show_lesson（只读）：在对话中播放上面五节课之一；无法显示的助手会收到课程标题、简介和链接。",
					"show_plans（只读）：你的剩余额度和 Tradely 的方案。",
				],
			},
			{
				heading: "可以这样问",
				bullets: [
					"期权交易者今天怎么看 NVDA？",
					"列出昨天所有中文的期权流帖子。",
					"这周哪些期权交易者看空 SPY？",
					"X 上最活跃的期权流交易者有哪些？",
					"用 Tradely 的课程讲讲看涨期权和看跌期权的区别。",
					"给我看看权利金、到期价值和盈亏是怎么回事。",
					"Delta 是什么？给我看这节课。",
					"教我 Gamma 敞口（GEX）。",
					"隐含波动率和已实现波动率有什么不同？",
				],
			},
			{
				heading: "隐私与限制",
				paragraphs: [
					"连接器只收到助手请求的内容：课程、股票代码、交易者账号或筛选条件，以及语言（如有）；不会收到你的对话内容。Tradely 只记录你的账户用了多少额度，不记录你问了什么。帖子是交易者的公开观点，课程仅供学习，均不构成投资建议。",
				],
				link: { href: "/privacy", label: "阅读隐私政策" },
			},
			{
				heading: "支持",
				paragraphs: [`连接器相关问题请发送邮件至 ${SUPPORT_EMAIL}。`],
			},
		],
	},
};

export const getConnectorPage = (locale: Locale) => pages[locale];
