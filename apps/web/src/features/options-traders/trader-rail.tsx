import { buttonVariants } from "@tradely/ui/components/button";
import { cn } from "@tradely/ui/lib/utils";
import { ArrowRightIcon, ArrowUpRightIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { useAnalytics } from "@/analytics/context";
import { AppLink } from "@/components/app-link";
import { SearchField } from "./controls";
import {
	type FeedPost,
	type FeedTrader,
	searchTraders,
	TOP_TRADERS,
	type TopTrader,
	TRADE_KINDS,
	type TradeKind,
	traderUrl,
} from "./feed-model";
import { FeedPanel, KIND_TEXT, KindMeaning } from "./feed-ui";
import { formatCompact } from "./model";
import { TraderAvatar } from "./trader-avatar";
import { useUiText } from "./ui-text";

type RowPlacement = "top_traders" | "directory";

/** One trader as a link to their X profile, where a reader can follow them. */
function TraderRow({
	trader,
	tickers,
	kind,
	views,
	placement,
}: {
	trader: FeedTrader;
	tickers?: readonly string[];
	kind?: TradeKind | null;
	/** Shown when the row has no tickers to say what the trader posts about. */
	views?: number | null;
	placement: RowPlacement;
}) {
	const { capture } = useAnalytics();
	const { t, lang } = useUiText();
	return (
		<a
			href={traderUrl(trader)}
			target="_blank"
			rel="noopener noreferrer"
			className="feed-trader-row"
			onClick={() =>
				capture("options_profile_opened", {
					surface: "options_traders",
					placement,
					platform: "x",
					handle: trader.handle,
				})
			}
		>
			<TraderAvatar profile={trader} size={36} />
			<span className="min-w-0 flex-1">
				<span className="block truncate font-semibold text-sm leading-tight">
					{trader.name}
				</span>
				<span className="mt-0.5 block font-mono text-muted-foreground text-xs [overflow-wrap:anywhere]">
					@{trader.handle}
					{tickers?.length ? ` · ${tickers.join(" · ")}` : ""}
					{kind ? (
						<span lang={lang} className="font-sans">
							{" · "}
							{t(KIND_TEXT[kind].label)}
						</span>
					) : null}
				</span>
				{views === undefined || views === null ? null : (
					<span
						lang={lang}
						className="mt-0.5 block truncate font-mono text-muted-foreground text-xs tabular-nums"
					>
						{t("optionsTraders.topPostViews", { count: formatCompact(views) })}
					</span>
				)}
			</span>
			<span
				lang={lang}
				className="inline-flex shrink-0 items-center gap-0.5 font-medium text-sm"
			>
				{t("optionsTraders.follow")}
				<ArrowUpRightIcon aria-hidden="true" size={14} />
			</span>
			<span lang={lang} className="sr-only">
				{" "}
				{t("optionsTraders.opensXProfile")}
			</span>
		</a>
	);
}

/** The way to the trader page, which lists everyone who posted often enough; none while it lists no one. */
function SeeAllTraders({
	count,
	className,
}: {
	count: number;
	className?: string;
}) {
	const { t, lang } = useUiText();
	if (count === 0) return null;
	return (
		<AppLink
			to="/options-traders/traders"
			lang={lang}
			className={cn(
				buttonVariants({ variant: "outline", size: "sm" }),
				"w-full",
				className,
			)}
		>
			{count === 1
				? t("optionsTraders.seeOneTrader")
				: t("optionsTraders.seeAllTraders", { count })}
			<ArrowRightIcon aria-hidden="true" size={14} className="ms-1" />
		</AppLink>
	);
}

/** The rail's list: the traders whose best post in the feed's selection drew the most views. */
function TopTradersPanel({
	traders,
	listed,
}: {
	traders: readonly TopTrader[];
	listed: number;
}) {
	const { t } = useUiText();
	return (
		<FeedPanel
			titleId="top-traders-title"
			title={t("optionsTraders.tradersToFollow")}
			subtitle={t("optionsTraders.rankedByViews")}
			className="hidden lg:block"
		>
			<ol>
				{traders.map((trader) => (
					<li key={trader.handle} className="feed-rail-item">
						<TraderRow
							trader={trader}
							tickers={trader.tickers}
							kind={trader.kind}
							placement="top_traders"
						/>
					</li>
				))}
			</ol>
			<SeeAllTraders count={listed} className="mt-3" />
		</FeedPanel>
	);
}

/** On a phone the rail sits under the feed, so the same traders come after the third post instead. */
export function TraderStrip({
	traders,
	listed,
}: {
	traders: readonly TopTrader[];
	listed: number;
}) {
	const { t, lang } = useUiText();
	if (traders.length === 0) return null;
	return (
		<section
			aria-labelledby="trader-strip-title"
			className="trader-surface feed-panel"
		>
			<h2 id="trader-strip-title" lang={lang} className="feed-panel-title">
				{t("optionsTraders.tradersToFollow")}
			</h2>
			<ol className="feed-strip">
				{traders.map((trader) => (
					<li key={trader.handle} className="feed-strip-item">
						<TraderRow
							trader={trader}
							tickers={trader.tickers}
							kind={trader.kind}
							placement="top_traders"
						/>
					</li>
				))}
			</ol>
			<SeeAllTraders count={listed} className="mt-2" />
		</section>
	);
}

/** Search every X author in the window, not only those in the feed: the directory, as one box. */
function TraderSearch({
	traders,
	posts,
}: {
	traders: readonly FeedTrader[];
	posts: readonly FeedPost[];
}) {
	const { capture } = useAnalytics();
	const { t, lang } = useUiText();
	const [query, setQuery] = useState("");
	const matches = useMemo(
		() => searchTraders(traders, query),
		[traders, query],
	);
	const lastSearch = useRef("");

	// A search counts once the visitor pauses typing; its text never leaves the page.
	const searched = query.trim();
	const matchingProfiles = matches.length;
	const matchingPosts = useMemo(() => {
		const handles = new Set(
			matches.map((trader) => trader.handle.toLowerCase()),
		);
		return posts.filter((post) => handles.has(post.handle.toLowerCase()))
			.length;
	}, [matches, posts]);
	useEffect(() => {
		if (!searched) {
			lastSearch.current = "";
			return;
		}
		if (searched === lastSearch.current) return;
		const timer = window.setTimeout(() => {
			lastSearch.current = searched;
			capture("options_list_filtered", {
				surface: "options_traders",
				filter: "search",
				matching_profiles: matchingProfiles,
				matching_posts: matchingPosts,
			});
		}, 1000);
		return () => window.clearTimeout(timer);
	}, [capture, searched, matchingProfiles, matchingPosts]);

	return (
		<section
			aria-label={t("optionsTraders.findTrader")}
			lang={lang}
			className="trader-surface feed-panel"
		>
			<SearchField
				label={t("optionsTraders.findTrader")}
				placeholder={
					traders.length === 1
						? t("optionsTraders.searchTradersOne")
						: t("optionsTraders.searchTraders", { count: traders.length })
				}
				value={query}
				lang={lang}
				onChange={setQuery}
			/>
			<p
				role="status"
				aria-live="polite"
				aria-atomic="true"
				lang={lang}
				className="mt-2 text-muted-foreground text-xs empty:hidden"
			>
				{searched
					? matches.length > 0
						? t("optionsTraders.searchMatches", { count: matches.length })
						: t("optionsTraders.searchNone")
					: ""}
			</p>
			{matches.length > 0 ? (
				<ol lang="en" className="mt-1">
					{matches.slice(0, TOP_TRADERS).map((trader) => (
						<li key={trader.handle} className="feed-rail-item">
							<TraderRow
								trader={trader}
								views={trader.topViews}
								placement="directory"
							/>
						</li>
					))}
				</ol>
			) : null}
		</section>
	);
}

/** The kinds of trade in the feed's posts, each with its meaning and lesson. */
function WordsPanel({ posts }: { posts: readonly FeedPost[] }) {
	const { t } = useUiText();
	const kinds = TRADE_KINDS.filter((kind) =>
		posts.some((post) => post.kind === kind),
	);
	if (kinds.length === 0) return null;
	return (
		<FeedPanel titleId="words-title" title={t("optionsTraders.wordsTitle")}>
			<ul>
				{kinds.map((kind) => (
					<li key={kind} className="feed-rail-item py-2.5 text-sm leading-snug">
						<KindMeaning kind={kind} className="text-muted-foreground" />
					</li>
				))}
			</ul>
		</FeedPanel>
	);
}

/**
 * Beside the feed on a wide screen, under it on a phone: the top traders (which a phone shows in
 * the feed instead), the search over every trader, and the words the posts use.
 */
export function TraderRail({
	top,
	listed,
	traders,
	allPosts,
	shownPosts,
}: {
	top: readonly TopTrader[];
	/** How many traders the trader page lists, for the panel's link to it. */
	listed: number;
	traders: readonly FeedTrader[];
	/** Every post on the page, for the search's count. */
	allPosts: readonly FeedPost[];
	/** The feed's selection, for the words. */
	shownPosts: readonly FeedPost[];
}) {
	return (
		<aside className="flex min-w-0 flex-col gap-4">
			{top.length > 0 ? (
				<TopTradersPanel traders={top} listed={listed} />
			) : null}
			<TraderSearch traders={traders} posts={allPosts} />
			<WordsPanel posts={shownPosts} />
		</aside>
	);
}
