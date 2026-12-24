import type { Locale } from "@/i18n/messages";

export type LegalPageId = "privacy" | "terms" | "risk-disclosure" | "cookies";

export type LegalSection = {
	heading: string;
	paragraphs?: readonly string[];
	bullets?: readonly string[];
};

export type LegalDocument = {
	title: string;
	intro: string;
	lastUpdated: string;
	sections: readonly LegalSection[];
};

export const legalPageIds: readonly LegalPageId[] = [
	"privacy",
	"terms",
	"risk-disclosure",
	"cookies",
];

const documents: Record<Locale, Record<LegalPageId, LegalDocument>> = {
	en: {
		privacy: {
			title: "Privacy policy",
			intro:
				"This policy explains how Tradely collects, uses, and protects information when you use the Tradely learning hub at tradely.ai.",
			lastUpdated: "Last updated: December 24, 2026",
			sections: [
				{
					heading: "Information we collect",
					paragraphs: [
						"When you create or use a Tradely account, we receive the identity and contact details provided through Neon Auth, such as your name, email address, and account identifiers.",
						"Lessons and practice are stateless: Tradely does not save lesson completion, practice answers, coaching or video position to an account or database. Visual scene bookmarks stay in your browser on this device. If you allow analytics, we also receive limited page-usage, learning-milestone, browser-performance, and error-diagnostic information through PostHog and Google Analytics 4. PostHog additionally records masked session replays and click, movement, and scroll heatmaps to help us understand usability. Replay text and inputs are masked; protected lesson content, images, video, canvas, and embedded frames are blocked. Recordings are retained for 30 days. PostHog may process the client IP for coarse location and bot detection, but the Tradely project discards it instead of storing it with events. Google Analytics may process device and approximate location data for aggregated reporting. Tradely removes query strings from its custom event payloads, and Google Analytics redacts email addresses plus selected sensitive query keys. Tradely does not send lesson text, payment details, or your email address to either analytics provider.",
						"Until you choose Allow analytics or Use necessary only, Tradely counts page views anonymously through PostHog, without cookies or browser storage. Each count records the page address without query strings, its title, the referring page, and your browser, operating system, device type, screen size, language and time zone. PostHog tells visitors apart for one day with a hash of the request's IP address and browser details and a secret that changes daily; the Tradely project does not keep the IP address, and these counts are not linked to you or your account. The count ends when you make either choice and does not run if your browser sends Do Not Track. The page that is open when you choose may already have been counted. Google Analytics receives nothing before you allow analytics.",
						"On the options-traders pages, X posts are shown as Tradely's own cards. Tradely loads no X script, sets no X cookies and loads no image or video from X for them: authors' pictures come through Tradely's own server. Links in a post open on X.",
					],
				},
				{
					heading: "Tradely connector for AI assistants",
					paragraphs: [
						"Tradely offers a connector for AI assistants such as Claude and ChatGPT at https://www.tradely.ai/mcp. Lessons and a daily preview of trader data need no sign-in. Other trader data does: you sign in to Tradely and allow the assistant to use your account, and the assistant receives an access token for it, not your password. When an assistant uses the connector, Tradely receives only the request: which lesson, list, ticker, trader handle or filters were asked for and, if the assistant gives one, the language. Tradely does not receive your messages or conversation. For your account it stores how many credits are left, how many were used this month, and your plan. It does not store which ticker or trader you asked about with your account.",
						"Our hosting provider, Vercel, keeps request logs, including the time, the lesson asked for and the IP address of the server or device that sent the request (usually the assistant's servers), for a limited time to run and secure the service. A lesson shown in an assistant runs inside that assistant's sandbox, loads nothing from tradely.ai and records no analytics. If you open the full lesson on tradely.ai, the rest of this policy applies. How the assistant handles your conversation is governed by its provider's policies.",
					],
				},
				{
					heading: "Tools directory submissions",
					paragraphs: [
						"When you submit a tool to the directory, Tradely stores what you enter, your account identifier and email address, the reviewer's decision and note and, if you pay for a faster review, the Stripe references for that payment. If the tool is accepted, what you entered about it is published, along with whether its maker or a reader sent it and whether the review was paid for. Your name and email address are not published. You can ask Tradely support to remove a submission.",
					],
				},
				{
					heading: "Billing information",
					paragraphs: [
						"Stripe processes payments for Tradely Pro and faster tool reviews, and remains the processor for previous course purchases, refunds, invoices, and subscription management. Tradely retains the customer and purchase references needed to support those records and to know whether Pro is active; payment status does not restrict lessons. Tradely never stores your full card number.",
					],
				},
				{
					heading: "How we use information",
					bullets: [
						"Provide, secure, and troubleshoot the learning hub.",
						"Count the credits an account uses through the connector, and support previous purchases without restricting free learning.",
						"Process payments and provide billing support through Stripe.",
						"With your permission, understand page usage, service reliability, performance, errors, and curriculum usability.",
					],
				},
				{
					heading: "Service providers and partner boundary",
					paragraphs: [
						"Our service providers may include Neon Auth for identity, Stripe for billing, Neon for the Tradely database, Vercel for application delivery, Cloudflare R2 for media storage, PostHog for anonymous page-view counts, and PostHog and Google Analytics for consented product analytics and error diagnostics. They process information only as needed to provide their infrastructure and services.",
						"TradingFlow is an independent partnered product. Tradely does not share your Neon Auth account, billing record, learning record, or customer identifiers with TradingFlow. Links to TradingFlow are outbound practice links; any TradingFlow account or subscription is governed by TradingFlow's own terms and privacy practices.",
					],
				},
				{
					heading: "Retention, deletion, and security",
					paragraphs: [
						"We retain account information while it is needed to provide the service, meet legal obligations, resolve disputes, and maintain security. You may request account deletion or correction through Tradely support. Some records may remain in backups or be retained where the law requires it.",
						"We use access controls, short-lived media URLs, encrypted transport, and provider security controls appropriate to the information involved. No online service can guarantee absolute security, so please protect your account credentials and contact us promptly about suspected misuse.",
					],
				},
				{
					heading: "Your choices and rights",
					paragraphs: [
						"Depending on where you live, you may have rights to access, correct, delete, restrict, or export personal information, and to object to certain processing. We will verify requests and respond as required by applicable law. You can request account changes through Tradely support, manage billing details in Stripe's customer portal, and optional analytics through Privacy choices in the Tradely footer.",
					],
				},
				{
					heading: "Children and policy changes",
					paragraphs: [
						"Tradely is intended for adults and is not directed to children under 13. We may update this policy when the service or legal requirements change; the updated date above indicates when the latest version took effect.",
						"For questions or privacy requests, contact Tradely support at support@tradely.ai.",
					],
				},
			],
		},
		terms: {
			title: "Terms of service",
			intro:
				"These terms govern your use of the Tradely learning hub, its curriculum, and member features.",
			lastUpdated: "Last updated: December 23, 2026",
			sections: [
				{
					heading: "Educational service",
					paragraphs: [
						"Tradely provides educational material, animated diagrams and worked examples about options research. The service is for learning and workflow practice only. It is not investment, legal, tax, accounting, or financial advice, and it does not recommend a security, trade, strategy, or position.",
					],
				},
				{
					heading: "Accounts and access",
					paragraphs: [
						"Keep your account information accurate and protect the credentials used with Neon Auth. Your account is personal unless Tradely has expressly agreed otherwise. Do not share access, bypass lesson controls, scrape protected media, or use another person's billing or account information.",
					],
				},
				{
					heading: "Connector credits and Tradely Pro",
					paragraphs: [
						"Trader data in the connector for AI assistants is metered in credits. One answered request uses one credit; requests that fail or find nothing use none. A new account receives a one-time allowance of free credits. The current allowance, prices and monthly credits are on the pricing page. Creating several accounts to collect free credits, or reselling or bulk-copying the data, is not allowed.",
						"Tradely Pro is a subscription that renews every month or year at the price shown at checkout, plus any tax, until you cancel. Pro credits reset at the start of each calendar month (UTC) and unused ones do not carry over. You can cancel at any time from the pricing page; Pro then stays active until the end of the period you paid for. Trader posts are the opinions of their authors, may be wrong or incomplete, and are not recommendations.",
					],
				},
				{
					heading: "Tools directory and faster reviews",
					paragraphs: [
						"The tools directory lists third-party products for information only. A listing is not a recommendation, and prices and features may have changed since the date shown. Submitting a tool is free. You must be allowed to share what you submit, it must be accurate, and you let Tradely edit and publish it. Tradely decides what is listed and may change or remove a listing at any time.",
						"A faster review is a one-time payment, at the price shown at checkout, for a decision within 48 hours of payment. It buys speed, not approval or position. If the tool is not accepted, Tradely refunds the full amount to your original payment method. Its page says that the review was paid for.",
					],
				},
				{
					heading: "Free learning and previous purchases",
					paragraphs: [
						"All current Tradely visual lessons are free and need no account. Practice is checked when you submit it and is not saved; it resets when you reload. Visual scene bookmarks are stored on this device. Previous purchases and subscriptions remain subject to their original billing terms and applicable refund and tax rules. Existing subscriptions must be canceled separately; free lesson access does not itself cancel them.",
					],
				},
				{
					heading: "TradingFlow partnership",
					paragraphs: [
						"TradingFlow is a separate service with its own accounts, pricing, availability, and data policies. Tradely does not create shared accounts or automatic TradingFlow access. Any previously promised partner benefit is handled separately through support.",
					],
				},
				{
					heading: "Content and acceptable use",
					paragraphs: [
						"Tradely's source code is open source under the MIT License, and its course content (lesson text, films, cases and their translations) is licensed under Creative Commons Attribution-NonCommercial-ShareAlike 4.0 (CC BY-NC-SA 4.0). You may use, adapt and share them on those licences' terms; the LICENSE and LICENSE-CONTENT.md files at github.com/evanzhousy/tradely-ai say what each covers.",
						"The Tradely name, owl and logos, TradingFlow's material and the third-party posts shown on the site are not covered by those licences and stay with their owners. Do not resell course content, interfere with the service, or remove licence or attribution notices.",
					],
				},
				{
					heading: "Availability and disclaimers",
					paragraphs: [
						"We work to keep Tradely available and accurate, but the service may change, be interrupted, or contain errors. Market data and linked services may be delayed or incomplete. We do not promise a particular trading, learning, or financial result. You are responsible for decisions made after using the material.",
					],
				},
				{
					heading: "Changes and contact",
					paragraphs: [
						"We may update these terms as the service evolves. Continued use after an update means you accept the revised terms. For questions, contact Tradely support through tradely.ai.",
					],
				},
			],
		},
		"risk-disclosure": {
			title: "Options risk disclosure",
			intro:
				"Options involve substantial risk and are not suitable for every investor. Read this disclosure before using Tradely's educational material or any linked practice tool.",
			lastUpdated: "Last updated: August 31, 2026",
			sections: [
				{
					heading: "You can lose the entire amount invested",
					paragraphs: [
						"An option can expire worthless. The premium, fees, and other amounts paid for a position may be lost in full. Some strategies can create losses substantially larger than the initial premium or require additional collateral.",
					],
				},
				{
					heading: "Leverage, assignment, and expiration",
					paragraphs: [
						"Leverage can magnify gains and losses. Short options may be assigned before expiration, and exercise or assignment can create stock or cash obligations. Expiration, settlement rules, liquidity, spreads, and early-closure constraints can materially change outcomes.",
					],
				},
				{
					heading: "Data and model limits",
					paragraphs: [
						"TradingFlow practice links and Tradely examples may use delayed, incomplete, or modeled information. Flow, Greeks, open interest, DEX, DEI, GEX, rankings, and recaps describe evidence or model outputs; they do not reveal another trader's intent or guarantee future prices.",
					],
				},
				{
					heading: "No recommendation",
					paragraphs: [
						"Nothing in Tradely is a recommendation to buy, sell, hold, exercise, or short any security or derivative. Assess your objectives, experience, liquidity, and risk capacity, and consult a qualified adviser when appropriate. You are solely responsible for your decisions and results.",
					],
				},
			],
		},
		cookies: {
			title: "Cookie policy",
			intro:
				"This policy describes the browser storage and cookies Tradely uses to keep the learning hub dependable and remember your choices.",
			lastUpdated: "Last updated: November 19, 2026",
			sections: [
				{
					heading: "Strictly necessary storage",
					paragraphs: [
						"Authentication and security cookies support Neon Auth sessions and request protection. A local visual-scene bookmark remembers the last scene opened in each lesson on this device; it contains lesson and scene identifiers, not answers, and is not sent to analytics. When you choose to save a guest exercise, this tab temporarily stores its actions, responses, case version and save identifier during sign-in, for up to 24 hours. This copy is removed after successful saving or when the tab closes and is never sent to analytics. A small tab preference prevents repeated registration prompts. Public lessons remain available without an account.",
					],
				},
				{
					heading: "Preference storage",
					paragraphs: [
						"Tradely stores your theme and language preference in your browser so the interface opens in the mode you selected. These preferences are not used to identify you across unrelated sites.",
					],
				},
				{
					heading: "Optional measurement",
					paragraphs: [
						"Tradely initializes PostHog and Google Analytics 4 in an opted-out state. Until you choose, the only measurement is an anonymous page-view count that sets no cookies and uses no browser storage, described in the Privacy Policy; it ends when you choose and does not run when your browser sends Do Not Track. No other analytics events are sent, and the Google tag is not loaded, until you choose Allow analytics. After consent, PostHog may use browser storage and cookies to connect page usage, learning milestones, web-vitals measurements, and error diagnostics across a session. Google Analytics 4 receives consented page views and typed product events for aggregate reporting. PostHog also captures heatmap coordinates and masked session replays after consent, with query-free URLs and 30-day recording retention. Replay text and inputs are masked; protected lesson content and media are blocked. Generic element-text autocapture, surveys, console logs, network request/response capture, and Google advertising signals remain disabled.",
						"Analytics is used for product improvement and reliability, not advertising. Tradely does not send the learner's email address, lesson text, payment details, or Neon Auth user ID to Google Analytics. PostHog identifies signed-in analytics only with the Neon Auth user ID.",
					],
				},
				{
					heading: "Your controls",
					paragraphs: [
						"Use Privacy choices in the Tradely footer to allow or withdraw optional analytics at any time. Withdrawing consent stops PostHog and Google Analytics capture and resets the PostHog browser identity. You can also clear browser storage or block cookies through your browser settings. Blocking necessary storage may sign you out or prevent billing and protected lesson features from working.",
					],
				},
			],
		},
	},
	zh: {
		privacy: {
			title: "隐私政策",
			intro:
				"本政策说明你使用 tradely.ai 学习中心时，Tradely 如何收集、使用和保护信息。",
			lastUpdated: "最后更新：2026 年 12 月 24 日",
			sections: [
				{
					heading: "我们收集的信息",
					paragraphs: [
						"创建或使用 Tradely 账户时，我们会从 Neon Auth 接收你提交的身份和联系方式，例如姓名、邮箱地址和账户标识符。",
						"课程与练习不保存状态：Tradely 不会把课程完成情况、练习答案、辅导或视频位置保存到账户或数据库。视觉场景书签只保存在你本设备的浏览器中。如果你允许分析，我们还会通过 PostHog 和 Google Analytics 4 接收有限的页面使用、学习里程碑、浏览器性能和错误诊断信息。PostHog 还会采集经过遮盖的会话回放以及点击、鼠标移动和滚动热图，以改进易用性。回放文字和输入内容会被遮盖；受保护的课程内容、图片、视频、画布和嵌入页面会被屏蔽。回放保留 30 天。PostHog 可能临时处理客户端 IP 用于粗略地区和机器人识别，但 Tradely 项目会丢弃该 IP，不把它与事件一起保存。Google Analytics 可能处理设备和大致位置数据用于汇总报告。Tradely 会从自定义事件载荷中移除查询参数，Google Analytics 会遮盖邮箱地址和选定的敏感查询键。Tradely 不会向任一分析服务发送课程正文、付款信息或邮箱地址。",
						"在你选择“允许分析”或“仅使用必要功能”之前，Tradely 会通过 PostHog 匿名统计页面浏览，不使用 Cookie 或浏览器存储。每次统计记录不含查询参数的页面地址、页面标题、来源页面，以及你的浏览器、操作系统、设备类型、屏幕尺寸、语言和时区。PostHog 使用请求的 IP 地址和浏览器信息加上每日更换的密钥生成哈希，只在一天内区分访客；Tradely 项目不保留 IP 地址，这些统计也不会与你或你的账户关联。你做出任一选择后，统计即停止；如果浏览器发送“请勿跟踪”（Do Not Track）信号，则不会统计。你做出选择时所在的页面可能已被统计。在你允许分析前，Google Analytics 不会收到任何数据。",
						"在期权交易者页面，X 帖子以 Tradely 自己的卡片展示。Tradely 不会为此加载 X 的脚本、设置 X 的 Cookie，也不会从 X 加载图片或视频：作者头像经由 Tradely 自己的服务器提供。帖子中的链接会在 X 上打开。",
					],
				},
				{
					heading: "面向 AI 助手的 Tradely 连接器",
					paragraphs: [
						"Tradely 在 https://www.tradely.ai/mcp 提供面向 Claude、ChatGPT 等 AI 助手的连接器，课程和交易者数据的每日预览无需登录。其他交易者数据需要登录：你登录 Tradely 并允许助手使用你的账户，助手会收到该账户的访问令牌，而不是你的密码。助手使用连接器时，Tradely 只收到请求本身：请求的是哪节课、课程列表、股票代码、交易者账号或筛选条件，以及助手提供的语言（如有）。Tradely 不会收到你的消息或对话内容。对于你的账户，Tradely 保存剩余额度、本月已用额度和你的方案，不会随账户保存你查询了哪只股票或哪位交易者。",
						"我们的托管服务商 Vercel 会在有限时间内保存请求日志，包括时间、请求的课程，以及发送请求的服务器或设备的 IP 地址（通常是助手的服务器），用于运行和保护服务。助手中显示的课程在该助手的沙盒内运行，不从 tradely.ai 加载任何内容，也不记录分析数据。如果你在 tradely.ai 打开完整课程，则适用本政策其余部分。助手如何处理你的对话，适用其提供方的政策。",
					],
				},
				{
					heading: "工具导航的提交内容",
					paragraphs: [
						"向工具导航提交工具时，Tradely 会保存你填写的内容、你的账户标识符和邮箱地址、审核结果与留言；如果你购买加急审核，还会保存该笔付款的 Stripe 引用。工具通过后，你填写的工具信息会公开，并注明由制作方还是读者提交，以及是否付费审核。你的姓名和邮箱地址不会公开。你可以联系 Tradely 支持删除提交内容。",
					],
				},
				{
					heading: "账单信息",
					paragraphs: [
						"Stripe 处理 Tradely Pro 和工具加急审核的付款，并继续处理历史课程购买、退款、发票和订阅管理。Tradely 保留处理这些账单以及判断 Pro 是否有效所需的客户和购买引用，付款状态不影响免费学习，且不会存储完整银行卡号。",
					],
				},
				{
					heading: "信息用途",
					bullets: [
						"提供、保护和排查学习中心。",
						"统计账户通过连接器使用的额度，并处理历史购买，不限制免费学习。",
						"通过 Stripe 处理付款并提供账单支持。",
						"经你允许，了解页面使用、服务可靠性、性能、错误和课程体验。",
					],
				},
				{
					heading: "服务供应商与合作边界",
					paragraphs: [
						"我们的服务供应商可能包括负责身份的 Neon Auth、负责账单的 Stripe、负责 Tradely 数据库的 Neon、负责应用交付的 Vercel、负责媒体存储的 Cloudflare R2，负责匿名页面浏览统计的 PostHog，以及负责经同意的产品分析和错误诊断的 PostHog 与 Google Analytics。他们仅在提供基础设施和服务所需范围内处理信息。",
						"TradingFlow 是独立运营的合作产品。Tradely 不向其分享账户、账单、学习记录或客户标识符；仅在练习链接中使用课程级归因参数。历史合作权益单独处理，TradingFlow 的账户、订阅和数据适用自己的政策。",
					],
				},
				{
					heading: "保存期限、删除与安全",
					paragraphs: [
						"我们会在提供服务、履行法律义务、处理争议和维护安全所需的期限内保存账户信息。你可以通过 Tradely 支持请求删除或更正账户信息；法律要求或备份需要时，部分记录可能继续保留。",
						"我们使用访问控制、短期媒体地址、加密传输和供应商安全控制来保护信息。任何在线服务都无法保证绝对安全，请保护账户凭据并及时报告可疑使用。",
					],
				},
				{
					heading: "你的选择与权利",
					paragraphs: [
						"根据所在地法律，你可能拥有访问、更正、删除、限制处理或导出个人信息，以及反对某些处理的权利。我们会验证请求，并依适用法律回复。你可以通过 Tradely 支持申请账户变更，在 Stripe 客户门户管理账单信息，并通过 Tradely 页脚的隐私设置管理可选分析。",
					],
				},
				{
					heading: "儿童与政策变更",
					paragraphs: [
						"Tradely 面向成年人，不针对 13 岁以下儿童。服务或法律要求变化时，我们可能更新本政策；上方日期表示最新版本生效时间。隐私问题或请求请发送邮件至 support@tradely.ai 联系 Tradely 支持。",
					],
				},
			],
		},
		terms: {
			title: "服务条款",
			intro: "本条款约束你对 Tradely 学习中心、课程内容和会员功能的使用。",
			lastUpdated: "最后更新：2026 年 12 月 23 日",
			sections: [
				{
					heading: "教育服务",
					paragraphs: [
						"Tradely 提供关于期权研究的教育材料、动画图解与完整示例，仅用于学习和流程练习，不构成投资、法律、税务、会计或金融建议，也不推荐任何证券、交易、策略或仓位。",
					],
				},
				{
					heading: "账户与访问",
					paragraphs: [
						"请保持账户信息准确，并保护 Neon Auth 凭据。除非 Tradely 明确同意，账户仅限本人使用。不得分享访问权限、绕过课程控制、抓取受保护媒体，或使用他人的账单和账户信息。",
					],
				},
				{
					heading: "连接器额度与 Tradely Pro",
					paragraphs: [
						"通过 AI 助手连接器查询交易者数据按额度计算。每次有结果的请求消耗一个额度，失败或没有找到内容的请求不消耗。新账户获得一次性的免费额度。当前的免费额度、价格和每月额度以价格页为准。不得为领取免费额度而创建多个账户，也不得转售或批量复制数据。",
						"Tradely Pro 是订阅服务，按结账时显示的价格（另加适用税费）每月或每年自动续订，直到你取消。Pro 额度在每个自然月初（UTC）重置，未用完的额度不结转。你可以随时在价格页取消，取消后 Pro 在已付费周期结束前仍然有效。交易者帖子是作者本人的观点，可能有误或不完整，不构成推荐。",
					],
				},
				{
					heading: "工具导航与加急审核",
					paragraphs: [
						"工具导航仅为提供信息而列出第三方产品。收录不构成推荐，价格和功能可能在所示日期之后有变化。提交工具免费。你须有权分享所提交的内容并保证其准确，并允许 Tradely 编辑和发布。Tradely 决定收录哪些工具，并可随时修改或移除。",
						"加急审核是一次性付款，按结账时显示的价格，在付款后 48 小时内给出结果。付款只加快审核，不保证通过，也不影响排序。如果工具未通过，Tradely 会将全款退回原付款方式。该工具的页面会注明审核为付费审核。",
					],
				},
				{
					heading: "免费学习与历史购买",
					paragraphs: [
						"所有现有 Tradely 视觉课程均免费，无需账户。练习在提交时检查，不会保存，刷新后重置。视觉场景书签保存在本设备。历史购买和订阅仍适用原有账单条款及相关退款和税务规则。已有订阅需单独取消，免费学习不会自动取消订阅。",
					],
				},
				{
					heading: "TradingFlow 合作关系",
					paragraphs: [
						"TradingFlow 为独立服务，其账户、价格、可用性与数据受自己的政策约束。Tradely 不创建共享账户或自动授予 TradingFlow 权限；以往承诺的合作权益通过支持渠道单独处理。",
					],
				},
				{
					heading: "内容与合理使用",
					paragraphs: [
						"Tradely 的源代码以 MIT 许可证开源；课程内容（课程文字、动画、案例及其译文）采用知识共享 署名-非商业性使用-相同方式共享 4.0 国际许可协议（CC BY-NC-SA 4.0）。你可以按这些许可的条款使用、改编和分享；各许可的适用范围见 github.com/evanzhousy/tradely-ai 中的 LICENSE 和 LICENSE-CONTENT.md 文件。",
						"Tradely 名称、猫头鹰形象和标志、TradingFlow 的材料以及网站上展示的第三方帖子不在这些许可范围内，权利归各自所有者。请勿转售课程内容、干扰服务运行，或移除许可与署名声明。",
					],
				},
				{
					heading: "可用性与免责声明",
					paragraphs: [
						"我们会努力保持 Tradely 可用和准确，但服务可能变化、中断或包含错误。市场数据和链接服务可能延迟或不完整。我们不保证特定交易、学习或财务结果；使用材料后的决定由你自行负责。",
					],
				},
				{
					heading: "变更与联系",
					paragraphs: [
						"服务演进时我们可能更新本条款。更新后继续使用即表示接受修订条款。如有问题，请通过 tradely.ai 联系 Tradely 支持。",
					],
				},
			],
		},
		"risk-disclosure": {
			title: "期权风险披露",
			intro:
				"期权涉及重大风险，并不适合所有投资者。在使用 Tradely 教育材料或任何练习工具前，请阅读本披露。",
			lastUpdated: "最后更新：2026 年 8 月 31 日",
			sections: [
				{
					heading: "可能损失全部投入",
					paragraphs: [
						"期权可能到期归零。为仓位支付的权利金、费用和其他金额可能全部损失；某些策略的损失可能显著超过初始权利金，或需要额外保证金。",
					],
				},
				{
					heading: "杠杆、指派与到期",
					paragraphs: [
						"杠杆会放大盈亏。卖出期权可能在到期前被指派，行权或指派可能产生股票或现金义务。到期、结算规则、流动性、价差和提前平仓限制都会改变结果。",
					],
				},
				{
					heading: "数据和模型限制",
					paragraphs: [
						"TradingFlow 练习链接和 Tradely 示例可能使用延迟、不完整或模型化信息。成交流、Greeks、未平仓量、DEX、DEI、GEX、排名和 recap 描述证据或模型输出，不能揭示其他交易者的意图，也不能保证未来价格。",
					],
				},
				{
					heading: "不构成推荐",
					paragraphs: [
						"Tradely 的任何内容都不是买入、卖出、持有、行权或做空任何证券或衍生品的推荐。请评估目标、经验、流动性和风险承受能力，必要时咨询合格顾问。你对自己的决定和结果负全部责任。",
					],
				},
			],
		},
		cookies: {
			title: "Cookie 政策",
			intro:
				"本政策说明 Tradely 使用哪些浏览器存储和 Cookie，以保持学习中心可靠并记住你的选择。",
			lastUpdated: "最后更新：2026 年 11 月 19 日",
			sections: [
				{
					heading: "必要存储",
					paragraphs: [
						"身份验证和安全 Cookie 支持 Neon Auth 会话与请求保护。本设备的视觉场景书签记录各课最后打开的场景，仅含课程和场景标识，不包含回答，也不发送给分析服务。选择保存访客练习时，当前标签页会在登录期间暂存操作、回答、案例版本和保存标识，最多保留 24 小时；保存成功或关闭标签页后移除，且不会发送给分析服务。标签页偏好用于避免重复注册提示。未登录也可阅读课程并进行访客练习。",
					],
				},
				{
					heading: "偏好存储",
					paragraphs: [
						"Tradely 会在浏览器保存主题和语言偏好，让界面下次以你选择的模式打开。这些偏好不会用于在无关网站识别你。",
					],
				},
				{
					heading: "可选统计",
					paragraphs: [
						"Tradely 会以默认退出状态初始化 PostHog 和 Google Analytics 4。在你做出选择前，唯一的统计是匿名页面浏览计数，不设置 Cookie，也不使用浏览器存储，详见隐私政策；你做出选择后即停止，浏览器发送“请勿跟踪”信号时不会运行。在你选择允许分析前，不会发送其他分析事件，也不会加载 Google 标签。同意后，PostHog 可能使用浏览器存储和 Cookie，把同一会话中的页面使用、学习里程碑、Web Vitals 和错误诊断关联起来。Google Analytics 4 会接收经同意的页面浏览和类型化产品事件用于汇总报告。同意后，PostHog 还会采集热图坐标和经过遮盖的会话回放，URL 不含查询参数，回放保留 30 天。回放文字和输入内容会被遮盖；受保护的课程内容和媒体会被屏蔽。通用元素文字自动采集、问卷、控制台日志、网络请求及响应采集和 Google 广告信号仍保持关闭。",
						"分析仅用于产品改进和可靠性，不用于广告。Tradely 不会向 Google Analytics 发送学习者的邮箱地址、课程正文、付款信息或 Neon Auth 用户 ID；登录后的 PostHog 分析仅使用 Neon Auth 用户 ID 作为标识。",
					],
				},
				{
					heading: "你的控制权",
					paragraphs: [
						"你可以随时通过 Tradely 页脚的隐私设置允许或撤回可选分析。撤回同意会停止 PostHog 和 Google Analytics 采集并重置 PostHog 浏览器身份。你也可以通过浏览器设置清除或阻止 Cookie；阻止必要存储可能导致退出登录，或使账单和受保护课程功能无法运行。",
					],
				},
			],
		},
	},
};

export function getLegalDocument(
	page: LegalPageId,
	locale: Locale,
): LegalDocument {
	return documents[locale][page] ?? documents.en[page];
}
