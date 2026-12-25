/**
 * Tradely's blog: dated announcements and stories, newest first. English only, like the guides.
 * This file is in the root bundle (the SEO page list reads it), so it stays free of imports.
 */
export type BlogPost = {
	slug: string;
	title: string;
	description: string;
	/** ISO dates. `updated` is set only when a post changes after it is published. */
	published: string;
	updated?: string;
	minutes: number;
	/** The post's one call to action, under its opening: a site path or a full https:// address. */
	action?: { href: string; label: string };
	/** Shown under the opening and used as the link-preview card, so 1200×630. */
	image: { src: string; alt: string; caption: string };
	sections: { id: string; title: string; body: string }[];
};

export const blogPosts: BlogPost[] = [
	{
		slug: "ask-claude-what-options-traders-are-saying",
		title: "Ask Claude what options traders are saying",
		description:
			"Tradely’s MCP server gives Claude and Claude Code the options-trader posts we collect from X and Reddit, by ticker and by trader. Every account gets 50 free credits a month.",
		published: "2026-12-22",
		minutes: 4,
		action: { href: "/connector", label: "Connect Tradely" },
		image: {
			src: "/brand/share/trader-data-in-claude.png",
			alt: "A question typed to Claude, “What are options traders saying about NVDA this week?”, above the four things Tradely can return: ticker sentiment, trader posts, a list of traders and one trader’s record.",
			caption:
				"One question, and the four kinds of trader data Claude can ask Tradely for.",
		},
		sections: [
			{
				id: "what-it-does",
				title: "Trader posts, where you already ask questions",
				body: "Every weekday, Tradely collects public posts by options traders on X and Reddit and records what each one is about: the tickers, the topic and, for X posts, whether the author sounds bullish or bearish. Until now you read that on [tradely.ai](/).\n\nNow your assistant can read it too. Connect Tradely to Claude or Claude Code, ask in plain words, and the answer comes back with the posts it is based on and links to the originals.",
			},
			{
				id: "ask",
				title: "What to ask",
				body: "- *What are options traders saying about NVDA this week?*\n- *Show me the latest bearish posts about TSLA, with links.*\n- *Which traders post most about SPY, and what is their latest view?*\n- *What has this trader posted lately, and do they lean bullish or bearish?*\n\nIn Claude Code you can go further: ask for the posts, then have it write them to a file, compare two weeks, or combine them with data you already have.",
			},
			{
				id: "price",
				title: "50 free credits a month, or 2,000 for $19",
				body: "Every answered request for trader data uses one credit. Every account gets **50 free credits a month**, with no card. A request that fails or finds nothing gives its credit back.\n\nWhen they run out, Claude tells you when they start again and shows the plans. **Tradely Pro** is $19 a month, or $190 a year, for 2,000 credits every month. The [pricing page](/pricing) has the details and the questions people ask.\n\nWhat was free stays free: the trader feed on tradely.ai, every options lesson, and the lessons that play inside Claude.",
			},
			{
				id: "connect",
				title: "How to connect",
				body: "**Claude on the web or desktop.** Open **Settings**, then **Connectors**, add a custom connector and paste `https://www.tradely.ai/mcp`. Choose **Connect**, then sign in to Tradely with Google or an email code.\n\n**Claude Code.** Run `claude mcp add --transport http tradely https://www.tradely.ai/mcp`, start Claude Code, type `/mcp`, choose **tradely** and authenticate in the browser window that opens.\n\nThe [connector page](/connector) has every step.",
			},
			{
				id: "limits",
				title: "What it is not",
				body: "These are other people’s opinions, collected from public posts. They can be wrong, late, or written by someone who already holds the trade. Tradely does not score how past calls turned out yet, and a crowded ticker is not a signal by itself. Nothing here is investment advice.\n\nTradely never receives your conversation. It sees the request Claude makes, and keeps a count of the credits your account has used, not what you asked. The [privacy policy](/privacy) has the details.\n\nSomething missing or wrong? Email [support@tradely.ai](mailto:support@tradely.ai).",
			},
		],
	},
	{
		slug: "tradely-lessons-in-claude",
		title: "Tradely’s options lessons now play inside Claude",
		description:
			"Tradely is now listed in Claude’s connector directory. Connect it, ask about calls and puts, delta or gamma exposure, and Claude can play the Tradely lesson in the chat.",
		published: "2026-12-07",
		minutes: 4,
		action: {
			href: "https://claude.ai/directory/connectors/tradely",
			label: "Open Tradely in Claude",
		},
		image: {
			src: "/brand/share/what-options-are.png",
			alt: "A frame from the Tradely lesson “Options: a paid right with a deadline”: if ALFA falls to $80, 100 shares bought at $100 lose $2,000; with a 95 put bought for $215, the loss stops at $715.",
			caption:
				"A frame from “Options: a paid right with a deadline”, one of the five lessons that can play in Claude.",
		},
		sections: [
			{
				id: "whats-new",
				title: "Lessons in the conversation",
				body: "Tradely is now listed in [Claude’s connector directory](https://claude.ai/directory/connectors/tradely). Connect it once, and when you ask Claude about calls and puts, delta or gamma exposure, Claude can play the Tradely lesson right in the chat: the same short animated film you would watch on tradely.ai, with its worked numbers, followed by a practice task you can try straight away.\n\nThe lessons are free and the connector is read-only. Since December 24, 2026 you sign in to Tradely when you connect.",
			},
			{
				id: "why",
				title: "Why a lesson instead of a written answer",
				body: "An assistant can explain an options idea in words, and it can draw a chart of its own. A Tradely lesson is built for one idea: the film walks through a single worked example, and every figure on screen comes from that example. The practice that follows asks you to use the idea, not repeat it.\n\nWith the connector, Claude can hand you that lesson instead of improvising one, and you can keep asking your own questions around it in the same conversation.",
			},
			{
				id: "lessons",
				title: "The five lessons it plays",
				body: "- [Options: a paid right with a deadline](/learn/what-options-are): what a call and a put give you, and what the premium pays for.\n- [Premium, payoff and profit](/learn/premium-payoff): both sides of the trade, and why in the money can still lose.\n- [Delta](/learn/delta): how an option’s price moves for a small stock move.\n- [Gamma exposure (GEX)](/learn/gamma-exposure): a snapshot built from stated assumptions.\n- [Implied and realized volatility](/learn/implied-realized-volatility): the volatility priced in, against the volatility the stock showed.\n\nFor every other lesson in the course, Claude gets the lesson’s title, a one-line summary and its link on tradely.ai, so it can point you to the right page.",
			},
			{
				id: "add-it",
				title: "How to add it",
				body: "1. Open [Tradely in Claude’s connector directory](https://claude.ai/directory/connectors/tradely) and choose **Connect**, then sign in to Tradely with Google or an email code.\n2. In a chat, check that Tradely is on: open the **+** menu in the message box and look under **Connectors**.\n3. Ask about an options concept, for example: *Explain calls vs puts with the Tradely lesson.*\n\nYou can also add it by its address, `https://www.tradely.ai/mcp`: as a custom connector in Claude, in ChatGPT’s developer mode, or in Claude Code with one command. The [connector page](/connector) has each step.",
			},
			{
				id: "privacy",
				title: "What the connector receives",
				body: "Only the lesson or list that was asked for and, if Claude passes one, a language (English or Chinese). It never receives your conversation, and a lesson played in the chat records no analytics. The [privacy policy](/privacy) has the details.\n\nLessons are educational, not investment advice.",
			},
			{
				id: "next",
				title: "Tell us what to add",
				body: "Five lessons play in the chat today. If there is a lesson you would like to watch there next, or something does not work, email [support@tradely.ai](mailto:support@tradely.ai).",
			},
		],
	},
];

export const getBlogPost = (slug: string) =>
	blogPosts.find((post) => post.slug === slug);

/** "2026-12-07" → "December 7, 2026", without the reader's time zone moving the day. */
export const formatPostDate = (date: string) =>
	new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
		year: "numeric",
		month: "long",
		day: "numeric",
		timeZone: "UTC",
	});
