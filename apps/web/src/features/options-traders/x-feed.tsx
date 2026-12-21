import { useLocation } from "@tanstack/react-router";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "@tradely/ui/components/empty";
import { InfoIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useAnalytics } from "@/analytics/context";
import type { OptionsListFilter } from "@/analytics/events";
import {
	TradingViewWidget,
	tradingViewSymbol,
} from "@/components/tradingview-widget";
import type { Locale } from "@/i18n/messages";
import { useI18n } from "@/i18n/provider";
import { getOlderPosts } from "@/server/options-traders";
import { ActionButton, ChipSelect, FilterSelect } from "./controls";
import {
	byHandle,
	DEFAULT_FEED_FILTERS,
	type FeedFilters,
	type FeedPost,
	feedFacets,
	filterLanguages,
	OLDER_MAX_DAYS,
	type OlderCursor,
	type PostAuthor,
	readerLanguages,
	selectFeed,
	type TradeKind,
	type XPage,
} from "./feed-model";
import {
	Chip,
	ChipRow,
	formatRange,
	KIND_TEXT,
	KindMeaning,
	NoScriptNote,
} from "./feed-ui";
import { languageLabel } from "./model";
import { PostGrid } from "./post-grid";
import { NoNewPosts, noNewPostsSince } from "./snapshot-ui";
import { TOPIC_LABELS } from "./topic-tabs";
import { useUiText } from "./ui-text";
import { XPostCard } from "./x-post-card";

/** Tickers shown as chips; the rest are in More. */
const TICKER_CHIPS = 7;

/** Older posts the reader has loaded for the current filters, and where the next page starts. */
type Older = {
	/** False until the reader asks for older posts; after that, scrolling loads the next page. */
	open: boolean;
	posts: FeedPost[];
	authors: PostAuthor[];
	/** The oldest loaded post, so the first page starts just before the latest posts. */
	next: OlderCursor | null;
	status: "idle" | "loading" | "error" | "done";
};
const CLOSED: Older = {
	open: false,
	posts: [],
	authors: [],
	next: null,
	status: "idle",
};

/** A language's name in the reader's language; "other" is the source's word for one it can't name. */
export function useLanguageName() {
	const { t, locale } = useI18n();
	return useMemo(() => {
		const names = new Intl.DisplayNames(["zh-Hans"], {
			type: "language",
			fallback: "code",
		});
		return (code: string) =>
			code === "other"
				? t("optionsTraders.languageOther")
				: locale === "zh"
					? (names.of(code) ?? code)
					: languageLabel(code);
	}, [t, locale]);
}

/**
 * One selection drives the chips' counts and the grid: the latest posts, newest first, then the
 * older ones the reader loaded with the same filters. A change of filter starts again at the latest.
 */
export function useFeed(page: XPage) {
	const { locale } = useI18n();
	const { capture } = useAnalytics();
	const [filters, setFilters] = useState(DEFAULT_FEED_FILTERS);
	const [older, setOlder] = useState<Older>(CLOSED);
	// The filters a request was made with, so an answer for older filters is dropped.
	const request = useRef(0);
	const posts = useMemo(() => {
		const seen = new Set(page.posts.map((post) => post.id));
		return [...page.posts, ...older.posts.filter((post) => !seen.has(post.id))];
	}, [page.posts, older.posts]);
	const authors = useMemo(
		() => byHandle([...page.authors, ...older.authors]),
		[page.authors, older.authors],
	);
	const selected = useMemo(
		() => selectFeed(posts, filters, locale),
		[posts, filters, locale],
	);
	const facets = useMemo(
		() => feedFacets(posts, filters, locale),
		[posts, filters, locale],
	);

	const loadOlder = useCallback(() => {
		if (older.status === "loading" || older.status === "done") return;
		const oldest = older.next ?? oldestOf(page.posts);
		if (!oldest) {
			setOlder((current) => ({ ...current, open: true, status: "done" }));
			return;
		}
		const id = ++request.current;
		setOlder((current) => ({ ...current, open: true, status: "loading" }));
		getOlderPosts({
			data: {
				before: oldest,
				topic: filters.topic === "all" ? null : filters.topic,
				ticker: filters.ticker === "all" ? null : filters.ticker,
				kind: filters.kind === "all" ? null : filters.kind,
				languages: filterLanguages(filters.language, locale),
			},
		})
			.then((result) => {
				if (id !== request.current) return;
				setOlder((current) => ({
					open: true,
					posts: [...current.posts, ...result.posts],
					authors: [...current.authors, ...result.authors],
					next: result.next,
					status: result.next ? "idle" : "done",
				}));
			})
			.catch(() => {
				if (id !== request.current) return;
				setOlder((current) => ({ ...current, status: "error" }));
			});
		if (older.posts.length === 0) {
			capture("options_list_filtered", {
				surface: "options_traders",
				filter: "older",
				matching_profiles: new Set(selected.map((post) => post.handle)).size,
				matching_posts: selected.length,
			});
		}
	}, [older, page.posts, filters, locale, capture, selected]);

	/** A reader's change of filter, counted with what it leaves; the feed starts again at the top. */
	function change(
		next: FeedFilters,
		filter: OptionsListFilter,
		value?: string,
	) {
		setFilters(next);
		request.current += 1;
		setOlder(CLOSED);
		const matching = selectFeed(page.posts, next, locale);
		capture("options_list_filtered", {
			surface: "options_traders",
			filter,
			...(value === undefined ? {} : { value }),
			matching_profiles: new Set(matching.map((post) => post.handle)).size,
			matching_posts: matching.length,
		});
		// Lets a later click on the same post link reveal it again.
		if (window.location.hash) {
			window.history.replaceState(
				window.history.state,
				"",
				window.location.pathname + window.location.search,
			);
		}
	}

	return {
		page,
		filters,
		setFilters,
		selected,
		authors,
		facets,
		locale,
		older,
		loadOlder,
		change,
		clear: () => change(DEFAULT_FEED_FILTERS, "clear"),
	};
}

/** The oldest of the latest posts, where the first page of older posts starts. */
function oldestOf(posts: readonly FeedPost[]): OlderCursor | null {
	let oldest: FeedPost | undefined;
	for (const post of posts) {
		if (
			!oldest ||
			post.postedAt < oldest.postedAt ||
			(post.postedAt === oldest.postedAt && post.id < oldest.id)
		)
			oldest = post;
	}
	return oldest ? { postedAt: oldest.postedAt, id: oldest.id } : null;
}

type Feed = ReturnType<typeof useFeed>;

/** Whether a language is the reader's whole default, which the first option already offers. */
function isOnlyDefault(language: string, locale: Locale): boolean {
	const languages = readerLanguages(locale);
	return languages.length === 1 && languages[0] === language;
}

/** Ticker and kind-of-trade chips, the post language and the order, over the grid. */
/** How many of the feed's most-named tickers TradingView's tape shows. */
const TAPE_TICKERS = 12;

/**
 * TradingView's ticker tape: logo, live price and day's move for the tickers the latest posts name
 * most. One widget for the whole feed, so the cards stay light.
 */
export function FeedTickerTape({ feed }: { feed: Feed }) {
	const { t } = useUiText();
	const tickers = feed.facets.tickers.values
		.slice(0, TAPE_TICKERS)
		.map(({ value }) => value);
	if (tickers.length === 0) return null;
	return (
		<TradingViewWidget
			widget="ticker-tape"
			label={t("optionsTraders.tickerTape")}
			config={{
				symbols: tickers.map((ticker) => ({
					proName: tradingViewSymbol(ticker),
					title: ticker,
				})),
				showSymbolLogo: true,
				displayMode: "adaptive",
			}}
			className="trader-surface min-h-[46px] overflow-hidden"
		/>
	);
}

export function FeedFilterBar({ feed }: { feed: Feed }) {
	const { t, lang } = useUiText();
	const languageName = useLanguageName();
	const { filters, facets, locale, change: onChange } = feed;
	const { metricsChecked } = feed.page;
	const staleSince = noNewPostsSince(
		feed.page.freshness,
		feed.page.postsThrough,
	);
	const [explained, setExplained] = useState<TradeKind | null>(null);
	const chipTickers = facets.tickers.values.slice(0, TICKER_CHIPS);
	const moreTickers = facets.tickers.values.slice(TICKER_CHIPS);
	// A chosen ticker stays a chip even when another filter would move it into More.
	const chosenInMore =
		filters.ticker !== "all" &&
		!chipTickers.some((item) => item.value === filters.ticker);
	const meaning = explained ?? (filters.kind === "all" ? null : filters.kind);

	return (
		<div data-trader-controls className="feed-filters">
			<ChipRow label={t("optionsTraders.topics")}>
				<Chip
					pressed={filters.topic === "all"}
					count={facets.topics.all}
					onClick={() => onChange({ ...filters, topic: "all" }, "topic", "all")}
				>
					{t("optionsTraders.topicAll")}
				</Chip>
				{facets.topics.values.map(({ value, count }) => (
					<Chip
						key={value}
						pressed={filters.topic === value}
						count={count}
						onClick={() =>
							onChange({ ...filters, topic: value }, "topic", value)
						}
					>
						{t(TOPIC_LABELS[value])}
					</Chip>
				))}
			</ChipRow>
			<ChipRow label={t("optionsTraders.ticker")}>
				<Chip
					pressed={filters.ticker === "all"}
					count={facets.tickers.all}
					onClick={() =>
						onChange({ ...filters, ticker: "all" }, "ticker", "all")
					}
				>
					{t("optionsTraders.topicAll")}
				</Chip>
				{chipTickers.map(({ value, count }) => (
					<Chip
						key={value}
						mono
						pressed={filters.ticker === value}
						count={count}
						onClick={() =>
							onChange({ ...filters, ticker: value }, "ticker", value)
						}
					>
						{value}
					</Chip>
				))}
				{moreTickers.length > 0 || chosenInMore ? (
					<ChipSelect
						label={t("optionsTraders.moreTickersLabel")}
						placeholder={t("optionsTraders.moreTickers")}
						lang={lang}
						value={chosenInMore ? filters.ticker : null}
						options={[
							...(chosenInMore &&
							!moreTickers.some((item) => item.value === filters.ticker)
								? [{ value: filters.ticker, label: filters.ticker, count: 0 }]
								: []),
							...moreTickers.map(({ value, count }) => ({
								value,
								label: value,
								count,
							})),
						]}
						onChange={(ticker) =>
							onChange({ ...filters, ticker }, "ticker", ticker)
						}
					/>
				) : null}
			</ChipRow>
			<ChipRow
				label={t("optionsTraders.kind")}
				footer={
					meaning ? (
						<p
							role="status"
							className="mt-2 max-w-[70ch] text-muted-foreground text-sm leading-snug"
						>
							<KindMeaning kind={meaning} id="kind-meaning" />
						</p>
					) : (
						<p role="status" className="sr-only" />
					)
				}
			>
				<Chip
					pressed={filters.kind === "all"}
					count={facets.kinds.all}
					onClick={() => {
						setExplained(null);
						onChange({ ...filters, kind: "all" }, "kind", "all");
					}}
				>
					{t("optionsTraders.topicAll")}
				</Chip>
				{facets.kinds.values.map(({ value, count }) => (
					<span key={value} className="feed-chip-pair">
						<Chip
							pressed={filters.kind === value}
							count={count}
							describedBy={meaning === value ? "kind-meaning" : undefined}
							onClick={() => {
								setExplained(null);
								onChange({ ...filters, kind: value }, "kind", value);
							}}
						>
							{t(KIND_TEXT[value].label)}
						</Chip>
						<button
							type="button"
							aria-pressed={meaning === value}
							aria-label={t("optionsTraders.whatKindMeans", {
								kind: t(KIND_TEXT[value].label),
							})}
							onClick={() =>
								setExplained((current) => (current === value ? null : value))
							}
							className="feed-chip-info"
						>
							<InfoIcon aria-hidden="true" size={15} />
						</button>
					</span>
				))}
			</ChipRow>
			<div className="feed-selects">
				<FilterSelect
					inline
					label={t("optionsTraders.postLanguage")}
					lang={lang}
					value={filters.language}
					options={[
						{
							value: "default",
							label: t("optionsTraders.readerLanguages", {
								count: facets.languages.reader,
							}),
							lang,
						},
						{
							value: "all",
							label: t("optionsTraders.allLanguages", {
								count: facets.languages.all,
							}),
							lang,
						},
						// A one-language default (English) is already the first option, so it isn't listed twice.
						...facets.languages.values
							.filter(({ value }) => !isOnlyDefault(value, locale))
							.map(({ value, count }) => ({
								value,
								label: t("optionsTraders.languageOption", {
									language: languageName(value),
									count,
								}),
								lang: locale === "zh" ? "zh-Hans" : undefined,
							})),
					]}
					onChange={(language) =>
						onChange({ ...filters, language }, "language", language)
					}
				/>
				<FilterSelect
					inline
					label={t("optionsTraders.sort")}
					lang={lang}
					value={filters.sort}
					options={[
						{ value: "views", label: t("optionsTraders.sortViews"), lang },
						{ value: "newest", label: t("optionsTraders.sortNewest"), lang },
					]}
					onChange={(sort) =>
						onChange(
							{ ...filters, sort: sort === "newest" ? "newest" : "views" },
							"sort",
							sort,
						)
					}
				/>
			</div>
			<NoScriptNote count={feed.page.posts.length} />
			<p lang={lang} className="text-muted-foreground text-xs leading-relaxed">
				{staleSince ? <NoNewPosts since={staleSince} /> : null}
				{t("optionsTraders.filedHint")}
				{/* Chinese sentences follow one another without a space. */}
				{lang ? "" : " "}
				{metricsChecked
					? t("optionsTraders.metricsChecked", {
							range: formatRange(
								metricsChecked.from,
								metricsChecked.to,
								locale,
							),
						})
					: t("optionsTraders.metricsUnread")}
			</p>
		</div>
	);
}

/**
 * The posts the filters select, in the chosen order, as a grid of Tradely's own cards: the latest
 * 24 hours first, then "Show older posts", after which scrolling to the end loads the next page.
 */
export function XFeed({ feed }: { feed: Feed }) {
	const { t, lang } = useUiText();
	const { page, selected, authors, setFilters, older, loadOlder } = feed;
	const hash = useLocation({
		select: (location) => location.hash.toLowerCase(),
	});
	const end = useRef<HTMLDivElement>(null);

	// A link to a post reveals it even when the filters left it out.
	useEffect(() => {
		if (!hash.startsWith("post-")) return;
		if (document.getElementById(hash)) return;
		if (!page.posts.some((post) => `post-${post.id}` === hash)) return;
		setFilters({ ...DEFAULT_FEED_FILTERS, language: "all" });
	}, [hash, page.posts, setFilters]);
	// Scroll once the change has committed and the grid has placed the target.
	// biome-ignore lint/correctness/useExhaustiveDependencies: the selection decides what can be scrolled to.
	useEffect(() => {
		if (hash.startsWith("post-"))
			document.getElementById(hash)?.scrollIntoView();
	}, [hash, selected]);

	// Once the reader has asked for older posts, reaching the end of the grid loads the next page.
	useEffect(() => {
		const target = end.current;
		if (!older.open || older.status !== "idle" || !target) return;
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((entry) => entry.isIntersecting)) loadOlder();
			},
			{ rootMargin: "800px 0px" },
		);
		observer.observe(target);
		return () => observer.disconnect();
	}, [older.open, older.status, loadOlder]);

	// A card shows only with its author, from the same read.
	const shown = selected.flatMap((post) => {
		const author = authors.get(post.handle.toLowerCase());
		return author ? [{ post, author }] : [];
	});

	return (
		<div className="flex min-w-0 flex-col gap-4">
			{shown.length > 0 ? (
				<PostGrid
					label={t("optionsTraders.postList")}
					layoutKey={shown.map(({ post }) => post.id).join(" ")}
				>
					{shown.map(({ post, author }, index) => (
						// The grid places each card with its own style, before hydration too.
						<li
							key={post.id}
							id={`post-${post.id}`}
							className="min-w-0 scroll-mt-24"
							suppressHydrationWarning
						>
							<XPostCard post={post} author={author} position={index + 1} />
						</li>
					))}
				</PostGrid>
			) : older.status === "loading" ? null : (
				<Empty lang={lang} className="trader-surface">
					<EmptyHeader>
						<EmptyTitle>{t("optionsTraders.noPostsTitle")}</EmptyTitle>
						<EmptyDescription>
							{t("optionsTraders.noLatestPostsDescription")}
						</EmptyDescription>
					</EmptyHeader>
					<div className="flex flex-wrap justify-center gap-2">
						{older.status === "done" ? null : (
							<ActionButton onClick={loadOlder}>
								{t("optionsTraders.showOlderPosts")}
							</ActionButton>
						)}
						<ActionButton variant="outline" onClick={feed.clear}>
							{t("optionsTraders.clearFilters")}
						</ActionButton>
					</div>
				</Empty>
			)}
			<div ref={end} data-trader-controls lang={lang}>
				{older.status === "loading" ? (
					<p role="status" className="text-muted-foreground text-sm">
						{t("optionsTraders.loadingOlderPosts")}
					</p>
				) : older.status === "error" ? (
					<div className="flex flex-wrap items-center gap-3">
						<p role="status" className="text-muted-foreground text-sm">
							{t("optionsTraders.olderPostsFailed")}
						</p>
						<ActionButton onClick={loadOlder}>
							{t("optionsTraders.tryAgain")}
						</ActionButton>
					</div>
				) : older.status === "done" ? (
					shown.length > 0 ? (
						<p className="text-muted-foreground text-sm">
							{t("optionsTraders.noOlderPosts", { days: OLDER_MAX_DAYS })}
						</p>
					) : null
				) : !older.open && shown.length > 0 ? (
					<ActionButton onClick={loadOlder}>
						{t("optionsTraders.showOlderPosts")}
					</ActionButton>
				) : null}
			</div>
		</div>
	);
}
