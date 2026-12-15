import { ArrowUpRightIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { useAnalytics } from "@/analytics/context";
import { SearchField } from "./controls";
import {
	type FeedPost,
	type FeedTrader,
	searchTraders,
	type TradeKind,
	traderUrl,
} from "./feed-model";
import { KIND_TEXT } from "./feed-ui";
import { formatCompact } from "./model";
import { TraderAvatar } from "./trader-avatar";
import { useUiText } from "./ui-text";

/** How many matching traders the search lists. */
const SEARCH_MATCHES = 8;

type RowPlacement = "directory";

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

/**
 * Search every X author in the window, not only those whose posts are shown: the directory, as one
 * box in the posts' filter row. Matches list under it as links to their X profiles.
 */
export function TraderSearch({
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
		<div lang={lang} className="feed-trader-search">
			<SearchField
				inline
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
				<ol lang="en" className="feed-search-results">
					{matches.slice(0, SEARCH_MATCHES).map((trader) => (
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
		</div>
	);
}
