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
				body: "Tradely is now listed in [Claude’s connector directory](https://claude.ai/directory/connectors/tradely). Connect it once, and when you ask Claude about calls and puts, delta or gamma exposure, Claude can play the Tradely lesson right in the chat: the same short animated film you would watch on tradely.ai, with its worked numbers, followed by a practice task you can try straight away.\n\nThe connector is free and read-only, and it needs no Tradely account.",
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
				body: "1. Open [Tradely in Claude’s connector directory](https://claude.ai/directory/connectors/tradely) and choose **Connect**. There is nothing to sign in to.\n2. In a chat, check that Tradely is on: open the **+** menu in the message box and look under **Connectors**.\n3. Ask about an options concept, for example: *Explain calls vs puts with the Tradely lesson.*\n\nYou can also add it by its address, `https://www.tradely.ai/mcp`: as a custom connector in Claude, in ChatGPT’s developer mode, or in Claude Code with one command. The [connector page](/connector) has each step.",
			},
			{
				id: "privacy",
				title: "What the connector receives",
				body: "Only the lesson or list that was asked for and, if Claude passes one, a language (English or Chinese). It receives no account, name or conversation, and a lesson played in the chat records no analytics. The [privacy policy](/privacy) has the details.\n\nLessons are educational, not investment advice.",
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
