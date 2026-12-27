/** Newest first. Add a dated entry here when a user-facing update is ready. */
export const changelog = [
	{
		id: "2026-12-27-translated-posts",
		date: "2026-12-27",
		dateLabel: "December 27, 2026",
		title: "Posts in your language, with the original one click away",
		summary:
			"Posts from X, Reddit and YouTube now show in English or Chinese, whichever you read the site in.",
		changes: [
			{
				title: "Translated first",
				description:
					"A post written in another language opens in yours, and says which language it came from. For Reddit and YouTube, the title is translated.",
			},
			{
				title: "Show original",
				description:
					"One click brings back the words as the trader wrote them. Translations are made by AI and can be wrong, so check the original before you rely on one.",
			},
		],
	},
	{
		id: "2026-12-25-full-day-searches",
		date: "2026-12-25",
		dateLabel: "December 25, 2026",
		title: "Whole days of posts, and clearer numbers, in your assistant",
		summary:
			"Ask Claude for every post from a day or any period in the last 90 days. You can now pick languages and sort by views, and sentiment says how many posts it counts.",
		changes: [
			{
				title: "Start and end times, page by page",
				description:
					"A post search takes a start and an end time. When more than 50 posts match, your assistant can get the next page, and further pages of the same search use no extra credit up to 500 posts.",
			},
			{
				title: "Languages and views",
				description:
					"Ask for posts in English only, or any languages you read, and for the most viewed first.",
			},
			{
				title: "Numbers that say what they count",
				description:
					"A bullish share now comes with how many posts took a side and how many were neutral or mixed. Each answer gives the period it really covers, and how many credits you have left.",
			},
			{
				title: "Excerpts that keep the figures",
				description:
					"An excerpt of a long post now includes later lines with strikes, prices and expiries. The full post is one link away.",
			},
		],
	},
	{
		id: "2026-12-25-monthly-free-credits",
		date: "2026-12-25",
		dateLabel: "December 25, 2026",
		title: "50 free credits, now every month",
		summary:
			"Free credits for trader data in Claude and Claude Code used to be given once. Every account now gets 50 each month, with no card.",
		changes: [
			{
				title: "A new count on the first of the month",
				description:
					"The count starts again at 00:00 UTC on the first of each month, and unused credits don't carry over. Accounts that had already used some start with a full 50 now.",
			},
			{
				title: "The same with Pro",
				description:
					"Pro still costs $19 a month for 2,000 credits. The 50 free credits come on top, and are used after them.",
			},
		],
	},
	{
		id: "2026-12-24-daily-preview",
		date: "2026-12-24",
		dateLabel: "December 24, 2026",
		title: "A free daily preview, and one sign-in when you connect",
		summary:
			"Ask Claude what traders are discussing today, and Tradely answers with the day's three most-discussed tickers, without using a credit. You now sign in to Tradely once, when you connect it.",
		changes: [
			{
				title: "A daily preview",
				description:
					"Each ticker comes with how many traders posted about it, the bullish and bearish counts, and its most-engaged post, linked.",
			},
			{
				title: "Sign in when you connect",
				description:
					"Everything in the connector now works from one Tradely sign-in, and new accounts get 50 free credits, no card needed. If you connected without signing in, connect Tradely again.",
			},
		],
	},
	{
		id: "2026-12-23-tools-directory",
		date: "2026-12-23",
		dateLabel: "December 23, 2026",
		title: "A directory of stock and options tools",
		summary:
			"Compare 59 AI, data and research tools for US stocks and options in one place, before you sign up for any of them.",
		changes: [
			{
				title: "The facts that are hard to find",
				description:
					"Each tool shows whether it covers options, how fresh its data is, whether it has an API or MCP server, its price, and the date those facts were checked.",
			},
			{
				title: "Submit a tool",
				description:
					"Sending a tool is free, and each one is checked by hand. A $29 option gets you a decision within 48 hours, with a full refund if the tool is not accepted. Payment never changes the order.",
			},
		],
	},
	{
		id: "2026-12-22-trader-data-in-claude",
		date: "2026-12-22",
		dateLabel: "December 22, 2026",
		title: "Trader data in Claude, with 50 free credits",
		summary:
			"Claude and Claude Code can now ask Tradely what options traders are saying, by ticker and by trader. New accounts start with 50 free credits; Tradely Pro is $19 a month.",
		changes: [
			{
				title: "Sign in once from your assistant",
				description:
					"The first time you ask about a ticker or a trader, your assistant asks you to sign in to Tradely. Lessons still need no account.",
			},
			{
				title: "Credits and Tradely Pro",
				description:
					"One answered request uses one credit, and requests that find nothing use none. Pro includes 2,000 credits a month.",
			},
			{
				title: "A new pricing page",
				description:
					"See your credits, compare the plans, and read what counts as a credit. The trader feed and every lesson on tradely.ai stay free.",
			},
		],
	},
	{
		id: "2026-12-07-tradely-in-claude",
		date: "2026-12-07",
		dateLabel: "December 7, 2026",
		title: "Tradely lessons inside Claude",
		summary:
			"Tradely is now listed in Claude’s connector directory. Connect it, and Claude can play five Tradely lessons in the chat, film and practice included.",
		changes: [
			{
				title: "Five lessons in the chat",
				description:
					"Options, premium and payoff, delta, gamma exposure, and implied against realized volatility play inside Claude. Ask about any other lesson and Claude gets its title, summary and link.",
			},
			{
				title: "How to add it",
				description:
					"Choose Connect on Tradely’s listing in Claude’s directory, or add www.tradely.ai/mcp by address. The connector page has each step.",
			},
			{
				title: "A Tradely blog",
				description:
					"Tradely now has a blog for news like this. Its first post explains what the connector does and what it receives.",
			},
		],
	},
	{
		id: "2026-11-14-beginner-guides",
		date: "2026-11-14",
		dateLabel: "November 14, 2026",
		title: "Three guides for your first trades",
		summary:
			"Three new free guides answer questions new option traders ask, each with a worked example you can change and a link into the lesson that goes further.",
		changes: [
			{
				title: "Choosing a strike and expiration",
				description:
					"Three strikes and three expiries on one view of a $100 stock: cost, break-even, daily time decay and the spread, in dollars.",
			},
			{
				title: "How many contracts to buy",
				description:
					"Size from what one contract can lose: an example 2% rule on a $10,000 account, and why the answer can be zero.",
			},
			{
				title: "Covered call vs cash-secured put",
				description:
					"One stock, both trades: premium kept, break-even, best and worst case, and when assignment can come.",
			},
		],
	},
	{
		id: "2026-11-13-selling-covered-options",
		date: "2026-11-13",
		dateLabel: "November 13, 2026",
		title: "Selling an option you can cover",
		summary:
			"A new lesson ends the core path: covered calls and cash-secured puts as your own trades. Two strategy lessons now work with your own positions instead of other traders' prints.",
		changes: [
			{
				title: "Covered calls and cash-secured puts",
				description:
					"Sell a call against shares you own and a put against cash set aside: what each keeps, can lose and ties up, and why assignment can come on any trading day.",
			},
			{
				title: "Strategies and rolls",
				description:
					"The roll in the strategies lesson is now your own: sell October, buy November, one order with one net cost.",
			},
			{
				title: "Straddles and condors",
				description:
					"Trades with no view on direction: your iron condor goes in as one order, and you judge the whole position at a closing price.",
			},
		],
	},
	{
		id: "2026-11-12-learn-to-trade-path",
		date: "2026-11-12",
		dateLabel: "November 12, 2026",
		title: "A core path for learning to trade options",
		summary:
			"The core path now runs from contracts, through what moves an option's price, to choosing and placing a trade. Reading other traders' flow and building research moved to an optional branch.",
		changes: [
			{
				title: "What moves a price comes early",
				description:
					"Delta, gamma, theta and vega, and implied against realized volatility follow the contract lessons, with their own checkpoint.",
			},
			{
				title: "Strike and expiry",
				description:
					"One view of a stock, three strikes and three expiries: what each costs, where it breaks even, and what the same move does to each.",
			},
			{
				title: "Size and exit",
				description:
					"Turn the loss you accept into a number of contracts, see what size does to a losing streak, and write your exit before you enter. Every rule is an example, not advice.",
			},
			{
				title: "A first trade, start to finish",
				description:
					"One call spread from the view to expiry: worst case, best case, break-even, the two-leg order, and what happens if the stock ends between the strikes.",
			},
			{
				title: "Dealers and hedging",
				description:
					"A primer opens the Greeks and structure branch: who sells the option you buy, how they hedge, and why nobody outside sees which side dealers hold.",
			},
			{
				title: "Four optional branches",
				description:
					"After the core path, pick any of: reading option flow and research; Greeks, volatility and structure; portfolios; workflows in TradingFlow. Earlier completions are kept.",
			},
		],
	},
	{
		id: "2026-10-01-tradingflow-workflows",
		date: "2026-10-01",
		dateLabel: "October 1, 2026",
		title: "Build your own workflows in TradingFlow",
		summary:
			"A third deeper branch, Workflows in TradingFlow, follows the core path with eight lessons on recipes, TradingFlow AI and your own agents, each paired with a lab in the live product.",
		changes: [
			{
				title: "Run recipes, then read them like an auditor",
				description:
					"Pick an official recipe by the question it answers, check which session a run shows, trace each sentence through the recipe map, and change its inputs without changing the question.",
			},
			{
				title: "Start from a checklist",
				description:
					"Turn a decision into steps a tool can check, and keep your version before Home resets it.",
			},
			{
				title: "Ask TradingFlow AI, then verify",
				description:
					"Sort each sentence of an AI answer into what the report shows, what you can calculate and what no data supports, and count the credits a conversation uses.",
			},
			{
				title: "Build your own Rank column",
				description:
					"Write a formula column on Rank Symbols whose units make sense, and keep a name with only a few trades from leading it.",
			},
			{
				title: "Change a recipe with AI",
				description:
					"Scope an edit so you can review it, undo one that changed more than you asked, and save a private recipe on purpose.",
			},
			{
				title: "Connect your own AI agent",
				description:
					"Connect Claude, Cursor, Codex or OpenClaw to TradingFlow's read-only tools, and prove the connection with a check that can fail.",
			},
			{
				title: "Labs open the right page",
				description:
					"A lesson's TradingFlow lab now opens the page it practices, such as Home, Rank Symbols or the agent connection settings, as well as recipes.",
			},
			{
				title: "Tidier text on phones",
				description:
					"Long statements in diagrams wrap inside their cards, and Chinese text no longer starts a line with a closing punctuation mark.",
			},
		],
	},
	{
		id: "2026-09-28-walkthrough-lessons",
		date: "2026-09-28",
		dateLabel: "September 28, 2026",
		title: "Predict, watch and explore every lesson",
		summary:
			"All 41 lessons are rebuilt as step-by-step walkthroughs set in one shared market, where a fictional stock called ALFA and its options carry from lesson to lesson.",
		changes: [
			{
				title: "Predict first",
				description:
					"Each scene opens with a question about what will happen next. Answer to see how your prediction compares, or skip straight to the explanation.",
			},
			{
				title: "Step through at your pace",
				description:
					"Move forward and back one step at a time, or play the steps at reading pace. Each step's result appears with its diagram, and your last scene is remembered on this device.",
			},
			{
				title: "Try it yourself",
				description:
					"After the steps, change the example and watch the diagram and its results follow.",
			},
			{
				title: "Drag the price",
				description:
					"In lessons with a price chart, drag across the chart in Explore to move ALFA's price, with a mouse or a finger, and watch the results follow as you go. A slider stays available for keyboard use.",
			},
			{
				title: "One market throughout",
				description:
					"Quotes, trades, positions and account figures come from the same stock, option chain and trading days, so a number you meet in one lesson means the same thing in the next.",
			},
			{
				title: "Order books in the same format",
				description:
					"The execution lessons walk an incoming order through the book one step at a time, replacing the separate animated and simplified views.",
			},
			{
				title: "Comfortable on any screen",
				description:
					"Diagrams reflow for phones, and animation turns off when your device asks for reduced motion.",
			},
		],
	},
	{
		id: "2026-09-28-syllabus-revision",
		date: "2026-09-28",
		dateLabel: "September 28, 2026",
		title: "Start from zero, and check yourself",
		summary:
			"Four new lessons for complete beginners lead into a core path with two deeper branches, and every lesson ends with an optional check.",
		changes: [
			{
				title: "Start from zero",
				description:
					"Four short lessons for people new to markets: shares and quotes, what an option is, how an options trade works, and how options lose money.",
			},
			{
				title: "Check yourself",
				description:
					"After each walkthrough, open an optional guided case with feedback, then solve a new case on your own. Your study mark does not depend on it.",
			},
			{
				title: "A core path, then two branches",
				description:
					"Contracts, trades, flow, research and written output come first. Greeks and market structure, and portfolios, follow as branches you can take in either order.",
			},
			{
				title: "New material",
				description:
					"A new lesson on sweeps, blocks and complex orders; the writer's side of an option and four expiry-day risks; and drawdown in the performance lesson.",
			},
			{
				title: "Clearer names",
				description:
					"Plain-language lesson titles and summaries, a corrected risk-reversal sign, and consistent Chinese terms for option writers.",
			},
		],
	},
	{
		id: "2026-09-15-animated-liquidity",
		date: "2026-09-15",
		dateLabel: "September 15, 2026",
		title: "Follow each fill through the book",
		summary:
			"The execution lesson now shows a labelled order moving through displayed liquidity, with matching price highlights and visible remaining quantities.",
		changes: [
			{
				title: "Compare limit and market orders",
				description:
					"Start either worked example directly, pause the explanation or replay it. The animation and order book use the same quantities and fills.",
			},
			{
				title: "Choose a simpler view",
				description:
					"Switch to the simplified diagram whenever you prefer. Reduced-motion preferences and animation loading failures automatically use that view.",
			},
		],
	},
	{
		id: "2026-09-14-foundation-learning-evidence",
		date: "2026-09-14",
		dateLabel: "September 14, 2026",
		title: "Clearer foundations and more meaningful progress",
		summary:
			"The first four lessons introduce their purpose and key terms, then test the concept in different situations.",
		changes: [
			{
				title: "Keep the privacy choice compact",
				description:
					"The initial analytics notice gives a short explanation with expandable details, keeping more of the learning page visible. Necessary storage and optional analytics remain separate choices.",
			},
			{
				title: "Know what your result records",
				description:
					"Exercise results explain whether they are guest work or saved to your account. Account results link to the separate study-mark action.",
			},
			{
				title: "Start with a worked example",
				description:
					"Each of the first four lessons opens with a practical question, a learning goal and a worked example. Expand key terms for definitions as you need them.",
			},
			{
				title: "See what you studied and what you practiced",
				description:
					"Personal study marks and independent exercise results now appear separately. Hints, written work needing review and earlier-version results keep their own labels.",
			},
			{
				title: "Apply the idea to a different case",
				description:
					"Foundation cases now contrast contract identity, missing terms, closing and assignment, costs and payoff, and physical and cash settlement. Previous attempts retain their original grading rules.",
			},
			{
				title: "Read your progress at a glance",
				description:
					"The course summary gives practice results their own space below study progress, making submitted exercises and independent checks easier to scan.",
			},
		],
	},
	{
		id: "2026-09-14-tradingflow-labs",
		date: "2026-09-14",
		dateLabel: "September 14, 2026",
		title: "Practice with guided TradingFlow Recipes",
		summary:
			"Three guided labs connect free lessons to unusual activity, gamma structure and session recaps in TradingFlow.",
		changes: [
			{
				title: "Follow a complete research task",
				description:
					"Review a free worked example, open the matching Recipe in a new tab, and use the lesson’s steps to inspect its evidence. TradingFlow access is required to run reports.",
			},
			{
				title: "Choose when to create an account",
				description:
					"Go straight to the partner platform, or save your Tradely exercise to a free account. Lesson progress remains separate from Recipe execution.",
			},
		],
	},
	{
		id: "2026-09-14-save-guest-learning",
		date: "2026-09-14",
		dateLabel: "September 14, 2026",
		title: "Keep your guest practice when you sign in",
		summary:
			"Save a result, your place, or a research exercise to a free account without starting over.",
		changes: [
			{
				title: "Save after trying a lesson",
				description:
					"A contextual save action keeps your pending exercise in the same tab while you sign in. Cancelling sign-in restores that pending work.",
			},
			{
				title: "Preserve existing work",
				description:
					"Saving checks the case version and keeps existing account attempts intact. Retrying an interrupted save does not create duplicate results.",
			},
		],
	},
	{
		id: "2026-09-13-free-learning",
		date: "2026-09-13",
		dateLabel: "September 13, 2026",
		title: "The complete curriculum is free",
		summary:
			"All 36 current lessons and interactive exercises are open without payment or an account.",
		changes: [
			{
				title: "Learn and practice freely",
				description:
					"Work through the full curriculum as a guest, or create a free account to save progress and attempts.",
			},
			{
				title: "Apply what you learn",
				description:
					"Relevant completed exercises link to TradingFlow, which remains a separate service with its own access and pricing.",
			},
			{
				title: "Previous purchases",
				description:
					"New Tradely purchases are retired. Signed-in learners can still manage previous billing and recover purchase records.",
			},
		],
	},
	{
		id: "2026-09-12-interactive-lessons",
		date: "2026-09-12",
		dateLabel: "September 12, 2026",
		title: "More ways to work through options concepts",
		summary:
			"Interactive lesson labs let you change an assumption and see how the example responds, step by step.",
		changes: [
			{
				title: "Explore the Greeks",
				description:
					"Work through delta, gamma, time, volatility and rates with interactive diagrams that connect changing inputs to an option’s behavior.",
			},
			{
				title: "Compare volatility",
				description:
					"Explore implied versus realized volatility and the shape of a volatility surface through visual examples.",
			},
			{
				title: "Practice the research process",
				description:
					"Work through option strategies, source timestamps and cohort audits with guided visual exercises. Examples are educational and hypothetical.",
			},
		],
	},
] as const;
