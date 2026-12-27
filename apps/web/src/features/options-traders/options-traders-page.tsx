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
	TRADE_KINDS,
	type XPage,
	type XPageData,
} from "./feed-model";
import { FeedPanel, formatRange, KindMeaning } from "./feed-ui";
import { PostsTradersSwitch, SourceSwitch } from "./section-switch";
import {
	Disclaimer,
	FreshnessPanel,
	OpenOptionTrades,
	SourceUnavailableNotice,
} from "./snapshot-ui";
import { useReloadForLanguage } from "./translated-text";
import { useUiText } from "./ui-text";
import { FeedFilterBar, useFeed, XFeed } from "./x-feed";

const TITLE = "What options traders are saying";
const DESCRIPTION =
	"What options traders on X posted in the latest 24 hours, newest first, and who wrote it. Scroll back through older posts, or ask about any ticker in Claude or ChatGPT with the Tradely connector.";
/** Tickers the first screen's panel ranks. */
const HERO_TICKERS = 6;

function Freshness({ page }: { page: XPage }) {
	const { freshness } = page;
	return (
		<FreshnessPanel
			freshness={freshness}
			dates={[
				...(freshness.dataSyncedAt
					? [{ label: "Last read", at: freshness.dataSyncedAt }]
					: []),
				{ label: "Posts through", at: page.postsThrough },
				{ label: "Metrics checked", range: page.metricsChecked },
				...(freshness.sourceUpdatedAt
					? [{ label: "Source updated", at: freshness.sourceUpdatedAt }]
					: []),
			]}
		>
			These dates describe the posts on this page, across all languages.
		</FreshnessPanel>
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
				range: page.latest
					? formatRange(page.latest.from, page.latest.to, locale)
					: formatRange(page.digestWindow.from, page.digestWindow.to, locale),
			})}
		>
			<ol lang="en" className="mt-2 flex flex-col gap-2.5">
				{counts.map(([ticker, count]) => (
					<li key={ticker} className="feed-bar">
						<AppLink
							to="/tickers/$symbol"
							params={{ symbol: ticker }}
							className="trader-link font-mono font-semibold text-sm"
						>
							{ticker}
						</AppLink>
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
								{t("optionsTraders.tickerPostsUnit")}
							</span>
						</span>
					</li>
				))}
			</ol>
		</FeedPanel>
	);
}

/**
 * Under the posts: the kinds of trade they are filed under, each with its meaning and the lesson
 * that teaches it. It follows the feed's selection, which the server renders too.
 */
function WordsPanel({ posts }: { posts: readonly FeedPost[] }) {
	const { t } = useUiText();
	const kinds = TRADE_KINDS.filter((kind) =>
		posts.some((post) => post.kind === kind),
	);
	if (kinds.length === 0) return null;
	return (
		<FeedPanel titleId="words-title" title={t("optionsTraders.wordsTitle")}>
			<ul
				// biome-ignore lint/a11y/noRedundantRoles: Safari drops the list role of a list styled list-style: none.
				role="list"
				className="feed-words"
			>
				{kinds.map((kind) => (
					<li key={kind} className="feed-words-item text-sm leading-normal">
						<KindMeaning kind={kind} className="text-muted-foreground" />
					</li>
				))}
			</ul>
		</FeedPanel>
	);
}

export function OptionsTradersPage({ data }: { data: XPageData }) {
	if (data.state === "ready") {
		return <TradersPage page={data.snapshot} listed={data.listedTraders} />;
	}
	return (
		<main lang="en" className="page-shell options-traders-page">
			<EnglishOnlyNote />
			<PostsTradersSwitch />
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

function TradersPage({ page, listed }: { page: XPage; listed: number }) {
	const { t } = useUiText();
	useReloadForLanguage();
	const feed = useFeed(page);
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

	const method = [
		{
			title: "What's here",
			body: "Public X posts, newest first: the latest 24 hours of collection, then older posts back to 90 days as you scroll. Replies, hidden rows and posts that don't match their X link are left out.",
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
			<PostsTradersSwitch traders={listed} />
			<PageIntro
				eyebrow="Options traders on X and Reddit"
				title={TITLE}
				description={DESCRIPTION}
				aside={<TickerPanel posts={inLanguage} page={page} />}
				className="options-traders-intro"
			>
				<div className="flex flex-wrap gap-2 sm:gap-3">
					<OpenOptionTrades surface="options_traders" variant="default" />
					<AppLink
						to="/connector"
						className={buttonVariants({ variant: "outline" })}
					>
						Ask in Claude or ChatGPT
					</AppLink>
					<a href="#method" className={buttonVariants({ variant: "ghost" })}>
						How this list is built
					</a>
				</div>
				<p className="text-muted-foreground text-xs leading-relaxed">
					Inclusion is not an endorsement or financial advice. Option Trades is
					part of TradingFlow, a separate product that needs its own account and
					a free trial or paid plan.
				</p>
			</PageIntro>

			<section
				id="posts"
				aria-label={t("optionsTraders.postList")}
				className="flex scroll-mt-24 flex-col gap-5"
			>
				<SourceSwitch />
				<FeedFilterBar feed={feed} />
				<XFeed feed={feed} />
			</section>

			<WordsPanel posts={feed.selected} />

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
						to="/learn"
						className={buttonVariants({ variant: "outline" })}
					>
						Learn options for free
					</AppLink>
					<OpenOptionTrades surface="options_traders" variant="outline" />
				</div>
			</section>

			<Disclaimer />
		</main>
	);
}
