import { useLocation } from "@tanstack/react-router";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "@tradely/ui/components/empty";
import { InfoIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { useAnalytics } from "@/analytics/context";
import type { OptionsListFilter } from "@/analytics/events";
import type { Locale } from "@/i18n/messages";
import { useI18n } from "@/i18n/provider";
import { ActionButton, ChipSelect, FilterSelect } from "./controls";
import {
	DEFAULT_FEED_FILTERS,
	FEED_STEP,
	type FeedFilters,
	type FeedTrader,
	feedFacets,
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
import { TraderSearch } from "./trader-search";
import { useUiText } from "./ui-text";
import { XPostCard } from "./x-post-card";

/** Tickers shown as chips; the rest are in More. */
const TICKER_CHIPS = 7;

const limitFor = (index: number) =>
	Math.ceil((index + 1) / FEED_STEP) * FEED_STEP;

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

/** One selection drives the chips' counts and the grid. */
export function useFeed(page: XPage) {
	const { locale } = useI18n();
	const { capture } = useAnalytics();
	const [filters, setFilters] = useState(DEFAULT_FEED_FILTERS);
	const [limit, setLimit] = useState(FEED_STEP);
	const selected = useMemo(
		() => selectFeed(page.posts, filters, locale),
		[page.posts, filters, locale],
	);
	const facets = useMemo(
		() => feedFacets(page.posts, filters, locale),
		[page.posts, filters, locale],
	);

	/** A reader's change of filter, counted with what it leaves; the feed starts again at the top. */
	function change(
		next: FeedFilters,
		filter: OptionsListFilter,
		value?: string,
	) {
		setFilters(next);
		setLimit(FEED_STEP);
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
		limit,
		setLimit,
		selected,
		facets,
		locale,
		change,
		clear: () => change(DEFAULT_FEED_FILTERS, "clear"),
	};
}

type Feed = ReturnType<typeof useFeed>;

/** Whether a language is the reader's whole default, which the first option already offers. */
function isOnlyDefault(language: string, locale: Locale): boolean {
	const languages = readerLanguages(locale);
	return languages.length === 1 && languages[0] === language;
}

/** Ticker and kind-of-trade chips, the post language and the order, over the grid. */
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
			<div className="feed-control-row">
				<TraderSearch traders={feed.page.traders} posts={feed.page.posts} />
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
			</div>
			<NoScriptNote count={FEED_STEP} />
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

/** The posts the filters select, in the chosen order, as a grid of Tradely's own cards. */
export function XFeed({
	feed,
	traders,
}: {
	feed: Feed;
	traders: ReadonlyMap<string, FeedTrader>;
}) {
	const { t, lang } = useUiText();
	const { page, selected, limit, setLimit, setFilters, locale } = feed;
	const hash = useLocation({
		select: (location) => location.hash.toLowerCase(),
	});

	// A link to a post reveals it even when the filters or "Show more" left it out.
	useEffect(() => {
		if (!hash.startsWith("post-")) return;
		if (document.getElementById(hash)) return;
		const target = page.posts.find((post) => `post-${post.id}` === hash);
		if (!target) return;
		const next = { ...DEFAULT_FEED_FILTERS, language: "all" };
		const index = selectFeed(page.posts, next, locale).indexOf(target);
		setFilters(next);
		setLimit(Math.max(FEED_STEP, limitFor(index)));
	}, [hash, page.posts, locale, setFilters, setLimit]);
	// Scroll once the change has committed and the grid has placed the target.
	// biome-ignore lint/correctness/useExhaustiveDependencies: the selection and limit decide what can be scrolled to.
	useEffect(() => {
		if (hash.startsWith("post-"))
			document.getElementById(hash)?.scrollIntoView();
	}, [hash, selected, limit]);

	// A card shows only with its author, from the same read.
	const shown = selected.slice(0, limit).flatMap((post) => {
		const author = traders.get(post.handle.toLowerCase());
		return author ? [{ post, author }] : [];
	});
	const more = Math.min(
		FEED_STEP,
		selected.length - Math.min(limit, selected.length),
	);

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
			) : (
				<Empty lang={lang} className="trader-surface">
					<EmptyHeader>
						<EmptyTitle>{t("optionsTraders.noPostsTitle")}</EmptyTitle>
						<EmptyDescription>
							{t("optionsTraders.noPostsDescription")}
						</EmptyDescription>
					</EmptyHeader>
					<ActionButton onClick={feed.clear}>
						{t("optionsTraders.clearFilters")}
					</ActionButton>
				</Empty>
			)}
			{more > 0 ? (
				<div data-trader-controls>
					<ActionButton
						lang={lang}
						onClick={() => setLimit((current) => current + FEED_STEP)}
					>
						{t("optionsTraders.showMorePosts", { count: more })}
					</ActionButton>
				</div>
			) : null}
		</div>
	);
}
