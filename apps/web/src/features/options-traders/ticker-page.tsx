import { buttonVariants } from "@tradely/ui/components/button";
import { type ReactNode, useState } from "react";
import { AppLink } from "@/components/app-link";
import { EnglishOnlyNote } from "@/components/english-only-note";
import { PageIntro } from "@/components/page-intro";
import {
	TradingViewWidget,
	tradingViewSymbol,
	tradingViewUrl,
} from "@/components/tradingview-widget";
import type { TickerPageData } from "@/server/tickers.server";
import { SourceLogo } from "./brand-icons";
import { Disclaimer } from "./snapshot-ui";
import { useReloadForLanguage, useTranslated } from "./translated-text";

type Ready = Extract<TickerPageData, { state: "ready" }>;

const BIAS_KEYS = ["bullish", "bearish", "neutral", "mixed"] as const;

const percent = (value: number) => `${Math.round(value * 100)}%`;
const day = (iso: string) =>
	new Date(iso).toLocaleDateString("en-US", {
		month: "short",
		day: "numeric",
		year: "numeric",
		timeZone: "UTC",
	});

/** Why TradingView's frames can stay empty, for the notices below. */
const BLOCKED_WHY =
	"A content blocker or a browser that doesn't allow outside frames can stop it.";

function MarketNotice({ children }: { children: ReactNode }) {
	return (
		<p
			role="status"
			className="trader-surface p-4 text-muted-foreground text-sm"
		>
			{children} {BLOCKED_WHY} The TradingView link below still opens it.
		</p>
	);
}

/**
 * TradingView's quote and chart for the ticker: its logo, price, day's move and price history.
 * Each widget that can't draw gets its own notice in its place; when both fail, one notice says so.
 */
function Market({ symbol }: { symbol: string }) {
	const name = tradingViewSymbol(symbol);
	const [quoteFailed, setQuoteFailed] = useState(false);
	const [chartFailed, setChartFailed] = useState(false);
	const both = quoteFailed && chartFailed;
	return (
		<section aria-labelledby="market-title" className="flex flex-col gap-3">
			<h2 id="market-title" className="sr-only">
				${symbol} price from TradingView
			</h2>
			<TradingViewWidget
				widget="symbol-info"
				label={`$${symbol} quote`}
				config={{ symbol: name, width: "100%" }}
				className="trader-surface min-h-[11rem] overflow-hidden px-2 py-1"
				onFailedChange={setQuoteFailed}
				fallback={
					<MarketNotice>
						{both
							? `TradingView's quote and price chart for $${symbol} didn't load in this browser.`
							: `TradingView's quote for $${symbol} didn't load in this browser.`}
					</MarketNotice>
				}
			/>
			<TradingViewWidget
				widget="advanced-chart"
				label={`$${symbol} price chart`}
				config={{
					symbol: name,
					autosize: true,
					interval: "D",
					style: "1",
					timezone: "America/New_York",
					allow_symbol_change: false,
					hide_side_toolbar: true,
					save_image: false,
					calendar: false,
					support_host: "https://www.tradingview.com",
				}}
				className="trader-surface h-[26rem] overflow-hidden sm:h-[30rem]"
				onFailedChange={setChartFailed}
				fallback={
					both ? null : (
						<MarketNotice>
							TradingView's price chart for ${symbol} didn't load in this
							browser.
						</MarketNotice>
					)
				}
			/>
			<p className="text-muted-foreground text-xs">
				Quote and chart by TradingView; US stocks are delayed 15 minutes.{" "}
				<a
					href={tradingViewUrl(symbol)}
					target="_blank"
					rel="noopener noreferrer"
					className="trader-link font-medium underline underline-offset-4"
				>
					Open ${symbol} on TradingView
				</a>
			</p>
		</section>
	);
}

function Stat({ label, value }: { label: string; value: string }) {
	return (
		<div className="trader-surface flex flex-col gap-1 p-4">
			<dt className="text-muted-foreground text-xs">{label}</dt>
			<dd className="font-mono font-semibold text-xl tabular-nums">{value}</dd>
		</div>
	);
}

function Stats({ data }: { data: Ready }) {
	const { sentiment } = data;
	return (
		<dl
			aria-label={`$${data.symbol} in numbers`}
			className="grid grid-cols-2 gap-3 sm:grid-cols-4"
		>
			<Stat label="Posts" value={String(sentiment.posts)} />
			<Stat label="Traders" value={String(sentiment.traders)} />
			<Stat
				label="Bullish of directional calls"
				value={
					sentiment.bullishShare === null
						? "No calls"
						: percent(sentiment.bullishShare)
				}
			/>
			<Stat
				label="Share of ticker mentions"
				value={`${percent(sentiment.mindshare)}${sentiment.mindshareRank ? ` (#${sentiment.mindshareRank})` : ""}`}
			/>
		</dl>
	);
}

function BiasBar({ data }: { data: Ready }) {
	const { bias } = data.sentiment;
	const total = BIAS_KEYS.reduce((sum, key) => sum + bias[key], 0);
	if (total === 0) return null;
	return (
		<section aria-labelledby="bias-title" className="trader-surface feed-panel">
			<h2 id="bias-title" className="feed-panel-title">
				Stated views on X
			</h2>
			<ol className="mt-2 flex flex-col gap-2.5">
				{BIAS_KEYS.map((key) => (
					<li key={key} className="feed-bar">
						<span className="text-sm capitalize">{key}</span>
						<span aria-hidden="true" className="feed-bar-track">
							<span
								className="feed-bar-fill"
								style={{
									width: `${Math.max((bias[key] / total) * 100, 2)}%`,
								}}
							/>
						</span>
						<span className="text-end font-mono text-muted-foreground text-sm tabular-nums">
							{bias[key]}
						</span>
					</li>
				))}
			</ol>
			<p className="mt-3 text-muted-foreground text-xs">
				Reddit posts carry no stated view, so they count toward posts only.
			</p>
		</section>
	);
}

function Excerpt({ post }: { post: Ready["posts"][number] }) {
	const { shown, lang, note } = useTranslated(post);
	return (
		<>
			{note}
			<p lang={lang} dir="auto" className="text-sm leading-relaxed">
				{shown?.text ?? post.excerpt}
			</p>
		</>
	);
}

function Posts({ data }: { data: Ready }) {
	return (
		<section aria-labelledby="ticker-posts" className="flex flex-col gap-3">
			<h2 id="ticker-posts" className="font-semibold text-lg">
				Posts naming ${data.symbol}, newest first
			</h2>
			<ul
				// biome-ignore lint/a11y/noRedundantRoles: Safari drops the list role of a list styled list-style: none.
				role="list"
				className="flex flex-col gap-3"
			>
				{data.posts.map((post) => (
					<li
						key={`${post.source}:${post.id}`}
						className="trader-surface flex flex-col gap-2 p-4"
					>
						<div className="flex flex-wrap items-center gap-x-2 text-sm">
							<SourceLogo
								platform={post.source === "x" ? "x.com" : "reddit.com"}
								size={20}
							/>
							<a
								href={post.authorUrl}
								target="_blank"
								rel="noopener noreferrer"
								className="trader-link font-semibold"
							>
								{post.source === "x" ? `@${post.author}` : `u/${post.author}`}
							</a>
							<span className="text-muted-foreground">
								{post.source === "x" ? "on X" : `in r/${post.subreddit}`} ·{" "}
								{day(post.postedAt)}
								{post.bias ? ` · ${post.bias}` : ""}
								{post.structure ? ` · ${post.structure}` : ""}
							</span>
						</div>
						{post.excerpt ? <Excerpt post={post} /> : null}
						<a
							href={post.url}
							target="_blank"
							rel="noopener noreferrer"
							className="trader-link text-sm underline underline-offset-4"
						>
							Read the original post
						</a>
					</li>
				))}
			</ul>
		</section>
	);
}

function Related({ data }: { data: Ready }) {
	if (data.related.length === 0) return null;
	return (
		<nav aria-labelledby="related-title" className="flex flex-col gap-2">
			<h2 id="related-title" className="font-semibold text-sm">
				Named in the same posts
			</h2>
			<ul className="flex flex-wrap gap-2">
				{data.related.map((item) => (
					<li key={item.ticker}>
						<AppLink
							to="/tickers/$symbol"
							params={{ symbol: item.ticker }}
							className={buttonVariants({ variant: "outline", size: "sm" })}
						>
							${item.ticker}
						</AppLink>
					</li>
				))}
			</ul>
		</nav>
	);
}

export function TickerPage({ data }: { data: TickerPageData }) {
	useReloadForLanguage();
	const title = `What options traders say about $${data.symbol}`;
	if (data.state !== "ready" || data.posts.length === 0) {
		return (
			<main lang="en" className="page-shell options-traders-page">
				<EnglishOnlyNote />
				<PageIntro
					eyebrow="Ticker"
					title={title}
					description={
						data.state === "ready"
							? `No tracked trader has posted about $${data.symbol} in the current window.`
							: "Trader posts can't be read right now. Try again in a few minutes."
					}
				>
					<AppLink
						to="/options-traders/x"
						className={buttonVariants({ variant: "outline" })}
					>
						See all trader posts
					</AppLink>
				</PageIntro>
				<Disclaimer />
			</main>
		);
	}
	return (
		<main lang="en" className="page-shell options-traders-page">
			<EnglishOnlyNote />
			<PageIntro
				eyebrow="Ticker"
				title={title}
				description={`Posts from options traders on X and Reddit that name $${data.symbol}, from ${day(data.coverage.from)} to ${day(data.coverage.to)}. Views measure attention, not accuracy.`}
			>
				<div className="flex flex-wrap gap-2 sm:gap-3">
					<AppLink
						to="/options-traders/x"
						className={buttonVariants({ variant: "default" })}
					>
						All trader posts
					</AppLink>
					<AppLink
						to="/connector"
						className={buttonVariants({ variant: "outline" })}
					>
						Ask about ${data.symbol} in Claude or ChatGPT
					</AppLink>
				</div>
			</PageIntro>
			<Market symbol={data.symbol} />
			<Stats data={data} />
			<BiasBar data={data} />
			<Posts data={data} />
			<Related data={data} />
			<Disclaimer />
		</main>
	);
}
