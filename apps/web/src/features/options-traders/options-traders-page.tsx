import { buttonVariants } from "@tradely/ui/components/button";
import { useMemo } from "react";
import { AppLink } from "@/components/app-link";
import { EnglishOnlyNote } from "@/components/english-only-note";
import { PageIntro } from "@/components/page-intro";
import { useI18n } from "@/i18n/provider";
import {
	DEFAULT_FEED_FILTERS,
	type FeedPost,
	selectFeed,
	topTraders,
	toXPage,
	tradersByHandle,
	type XPage,
} from "./feed-model";
import { FeedPanel, formatRange } from "./feed-ui";
import type { LiveSnapshot, TradersPageData } from "./model";
import {
	FreshnessPanel,
	NoNewPosts,
	noNewPostsSince,
	OpenOptionTrades,
	RemovalContact,
	recordedDate,
	SourceUnavailableNotice,
} from "./snapshot-ui";
import { TraderRail } from "./trader-rail";
import { useUiText } from "./ui-text";
import { FeedFilterBar, useFeed, XFeed } from "./x-feed";

const TITLE = "Traders to follow";
const DESCRIPTION =
	"What options traders on X posted in the last 21 days, and who wrote it. Most viewed first: views measure attention, not accuracy.";
/** Tickers the first screen's panel ranks. */
const HERO_TICKERS = 6;

function Freshness({ page }: { page: XPage }) {
	const { freshness } = page;
	return (
		<FreshnessPanel
			freshness={freshness}
			dates={[
				...(freshness.dataSyncedAt
					? [recordedDate("Last read", freshness.dataSyncedAt)]
					: []),
				recordedDate("Posts through", page.postsThrough),
				{
					label: "Metrics checked",
					dateTime: null,
					text: page.metricsChecked
						? formatRange(
								page.metricsChecked.from,
								page.metricsChecked.to,
								"en",
							)
						: "Not recorded",
				},
				...(freshness.sourceUpdatedAt
					? [recordedDate("Source updated", freshness.sourceUpdatedAt)]
					: []),
			]}
		>
			These dates describe the posts on this page, across all languages.
		</FreshnessPanel>
	);
}

function Disclaimer() {
	return (
		<p className="text-muted-foreground text-xs leading-relaxed">
			Educational and informational only, not financial advice. Inclusion is not
			an endorsement, and post metrics change over time. See the{" "}
			<AppLink
				to="/risk-disclosure"
				className="trader-link underline underline-offset-4"
			>
				risk disclosure
			</AppLink>
			. <RemovalContact />
		</p>
	);
}

/** What the posts in the reader's language are about: the tickers they name most. */
function TickerPanel({
	posts,
	page,
}: {
	posts: readonly FeedPost[];
	page: XPage;
}) {
	const { t, lang } = useUiText();
	const { locale } = useI18n();
	const counts = useMemo(() => {
		const tally = new Map<string, number>();
		for (const post of posts) {
			for (const ticker of post.tickers) {
				tally.set(ticker, (tally.get(ticker) ?? 0) + 1);
			}
		}
		return [...tally]
			.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
			.slice(0, HERO_TICKERS);
	}, [posts]);
	const authors = new Set(posts.map((post) => post.handle.toLowerCase())).size;
	const most = counts[0]?.[1] ?? 1;
	return (
		<FeedPanel
			titleId="window-title"
			title={t("optionsTraders.windowOnX")}
			subtitle={t("optionsTraders.windowSummary", {
				posts: posts.length,
				traders: authors,
				range: formatRange(
					page.digestWindow.from,
					page.digestWindow.to,
					locale,
				),
			})}
		>
			<ol lang="en" className="mt-2 flex flex-col gap-2.5">
				{counts.map(([ticker, count]) => (
					<li key={ticker} className="feed-bar">
						<span className="font-mono font-semibold text-sm">{ticker}</span>
						<span aria-hidden="true" className="feed-bar-track">
							<span
								className="feed-bar-fill"
								style={{ width: `${Math.max((count / most) * 100, 2)}%` }}
							/>
						</span>
						<span className="text-end font-mono text-muted-foreground text-sm tabular-nums">
							{count}
							<span lang={lang} className="sr-only">
								{" "}
								posts
							</span>
						</span>
					</li>
				))}
			</ol>
		</FeedPanel>
	);
}

export function OptionsTradersPage({ data }: { data: TradersPageData }) {
	if (data.state === "ready") {
		return <TradersPage snapshot={data.snapshot} />;
	}
	return (
		<main lang="en" className="page-shell options-traders-page">
			<EnglishOnlyNote />
			<PageIntro
				eyebrow="Who to read"
				title={TITLE}
				description={DESCRIPTION}
				className="options-traders-intro"
			>
				<div className="flex flex-wrap gap-3">
					<OpenOptionTrades surface="options_traders" variant="outline" />
				</div>
			</PageIntro>
			<SourceUnavailableNotice state={data.state} />
			<Disclaimer />
		</main>
	);
}

function TradersPage({ snapshot }: { snapshot: LiveSnapshot }) {
	const page = useMemo(() => toXPage(snapshot), [snapshot]);
	const feed = useFeed(page);
	const traders = useMemo(() => tradersByHandle(page.traders), [page.traders]);
	const top = useMemo(
		() => topTraders(feed.selected, traders),
		[feed.selected, traders],
	);
	// The panel follows the language filter only, so it doesn't change with every chip.
	const inLanguage = useMemo(
		() =>
			selectFeed(
				page.posts,
				{ ...DEFAULT_FEED_FILTERS, language: feed.filters.language },
				feed.locale,
			),
		[page.posts, feed.filters.language, feed.locale],
	);
	const staleSince = noNewPostsSince(page.freshness, page.postsThrough);

	const method = [
		{
			title: "What's here",
			body: "Public X posts from the last 21 days, most viewed first, at most three per trader. Replies, hidden rows and posts that don't match their X link are left out.",
		},
		{
			title: "What the labels mean",
			body: "Tickers and kinds of trade are filed by our collection and can be wrong; open the post to check. Views measure attention, not trading returns, and inclusion is not an endorsement.",
		},
		{
			title: "Where the data comes from",
			body: "TradingFlow collects public X and Reddit posts by automated search; Tradely reads them from one database and checks each against its own link.",
		},
	];

	return (
		<main lang="en" className="page-shell options-traders-page">
			<EnglishOnlyNote />
			<PageIntro
				eyebrow="Who to read"
				title={TITLE}
				description={DESCRIPTION}
				aside={<TickerPanel posts={inLanguage} page={page} />}
				className="options-traders-intro"
			>
				<div className="flex flex-wrap gap-2 sm:gap-3">
					<OpenOptionTrades surface="options_traders" variant="default" />
					<a href="#method" className={buttonVariants({ variant: "outline" })}>
						How this list is built
					</a>
				</div>
				<p className="text-muted-foreground text-xs leading-relaxed">
					Inclusion is not an endorsement or financial advice. Option Trades is
					part of TradingFlow, a separate product that needs its own account and
					a free trial or paid plan.
				</p>
			</PageIntro>

			{staleSince ? <NoNewPosts since={staleSince} /> : null}

			<section
				id="posts"
				aria-label="Posts and traders"
				className="flex scroll-mt-24 flex-col gap-5"
			>
				<FeedFilterBar feed={feed} />
				<div className="feed-layout">
					<XFeed feed={feed} traders={traders} top={top} />
					<TraderRail
						top={top}
						traders={page.traders}
						allPosts={page.posts}
						shownPosts={feed.selected}
					/>
				</div>
			</section>

			<section
				id="method"
				aria-labelledby="method-title"
				className="trader-section"
			>
				<h2 id="method-title" className="trader-section-title">
					How this list is built
				</h2>
				<Freshness page={page} />
				<div className="grid gap-4 md:grid-cols-3">
					{method.map((step) => (
						<article key={step.title} className="trader-surface p-6">
							<h3 className="font-semibold text-lg">{step.title}</h3>
							<p className="mt-2 text-muted-foreground text-sm leading-relaxed">
								{step.body}
							</p>
						</article>
					))}
				</div>
			</section>

			<section
				aria-labelledby="check-title"
				className="trader-surface flex flex-col items-start gap-4 p-8"
			>
				<h2 id="check-title" className="font-semibold text-2xl tracking-tight">
					Check a print yourself
				</h2>
				<p className="max-w-[65ch] text-muted-foreground text-sm leading-relaxed sm:text-base">
					Most of these posts name a strike, an open-interest change or a gamma
					wall. Tradely's free course teaches you how to read one, and
					TradingFlow's Option Trades tape shows the prints behind a claim.
				</p>
				<div className="flex flex-wrap gap-3">
					<AppLink
						to="/courses/tradingflow-foundations"
						className={buttonVariants({ variant: "outline" })}
					>
						Explore the curriculum
					</AppLink>
					<OpenOptionTrades surface="options_traders" variant="outline" />
				</div>
			</section>

			<Disclaimer />
		</main>
	);
}
