import { buttonVariants } from "@tradely/ui/components/button";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "@tradely/ui/components/empty";
import { cn } from "@tradely/ui/lib/utils";
import { ArrowUpRightIcon, ChevronDownIcon } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";

import { useAnalytics } from "@/analytics/context";
import { AppLink } from "@/components/app-link";
import { EnglishOnlyNote } from "@/components/english-only-note";
import { PageIntro } from "@/components/page-intro";
import type { Locale } from "@/i18n/messages";
import { useI18n } from "@/i18n/provider";
import { ActionButton, FilterSelect, SearchField } from "./controls";
import { type FeedPost, traderUrl } from "./feed-model";
import {
	Chip,
	ChipRow,
	formatRange,
	KIND_TEXT,
	KindMeaning,
	useFormatDay,
} from "./feed-ui";
import { formatCompact } from "./model";
import { PostsTradersSwitch } from "./section-switch";
import {
	Disclaimer,
	FreshnessPanel,
	NoNewPosts,
	noNewPostsSince,
	SourceUnavailableNotice,
} from "./snapshot-ui";
import { TraderAvatar } from "./trader-avatar";
import {
	DEFAULT_TRADER_FILTERS,
	kindFacets,
	type ListedTrader,
	MIN_TRADER_POSTS,
	selectTraders,
	TRADER_POSTS_STEP,
	TRADER_STEP,
	type TraderFilters,
	type TraderList,
	type TraderListData,
	type TraderPostsResponse,
} from "./trader-list-model";
import { useUiText } from "./ui-text";
import { useLanguageName } from "./x-feed";
import { XPostCard } from "./x-post-card";

const TITLE = "Options traders on X";
const DESCRIPTION = `Everyone who posted about options on X at least ${MIN_TRADER_POSTS} times in the last 21 days, counting only posts filed under Options Flow, with their most-viewed one, the tickers they name most and the kinds of trade they post about. Views measure attention, not accuracy.`;

/** The intro's links; the method link only where the method section is on the page. */
/** The way to the method section; the switch above the intro is the way back to the posts. */
function MethodLink() {
	return (
		<div className="flex flex-wrap gap-2 sm:gap-3">
			<a href="#method" className={buttonVariants({ variant: "outline" })}>
				How this list is built
			</a>
		</div>
	);
}

export function TraderListPage({ data }: { data: TraderListData }) {
	if (data.state === "ready") return <ListedTraders list={data.snapshot} />;
	return (
		<main
			lang="en"
			className="page-shell options-traders-page trader-list-page"
		>
			<EnglishOnlyNote />
			<PostsTradersSwitch />
			<PageIntro
				eyebrow="Who to read"
				title={TITLE}
				description={DESCRIPTION}
			/>
			<SourceUnavailableNotice state={data.state} />
			<Disclaimer />
		</main>
	);
}

function ListedTraders({ list }: { list: TraderList }) {
	const { t, lang } = useUiText();
	const { locale } = useI18n();
	const [filters, setFilters] = useState(DEFAULT_TRADER_FILTERS);
	const [limit, setLimit] = useState(TRADER_STEP);
	const selected = useMemo(
		() => selectTraders(list.traders, filters),
		[list.traders, filters],
	);
	const facets = useMemo(
		() => kindFacets(list.traders, filters),
		[list.traders, filters],
	);
	const staleSince = noNewPostsSince(list.freshness, list.postsThrough);
	const filtered = filters.kind !== "all" || filters.query.trim() !== "";
	const shown = selected.slice(0, limit);
	const more = Math.min(TRADER_STEP, selected.length - shown.length);
	const total = list.traders.length;

	/** A change of filter starts the list again at the top. */
	function change(next: TraderFilters) {
		setFilters(next);
		setLimit(TRADER_STEP);
	}

	const range = formatRange(
		list.digestWindow.from,
		list.digestWindow.to,
		locale,
	);
	const rule = (
		<p lang={lang} className="text-muted-foreground text-xs leading-relaxed">
			{staleSince ? <NoNewPosts since={staleSince} /> : null}
			{total === 1
				? t("optionsTraders.listRuleOne", { min: MIN_TRADER_POSTS, range })
				: t("optionsTraders.listRule", {
						count: total,
						min: MIN_TRADER_POSTS,
						range,
					})}
			{" · "}
			{t("optionsTraders.viewsAttention")}
		</p>
	);

	return (
		<main
			lang="en"
			className="page-shell options-traders-page trader-list-page"
		>
			<EnglishOnlyNote />
			<PostsTradersSwitch traders={total} />
			<PageIntro eyebrow="Who to read" title={TITLE} description={DESCRIPTION}>
				<MethodLink />
			</PageIntro>

			<section
				id="traders"
				aria-labelledby="traders-title"
				className="flex scroll-mt-24 flex-col gap-5"
			>
				{/* The list's heading, between the page's h1 and each trader's h3; the rule line and
				    the filters already say what the list is, so it is for screen readers only. */}
				<h2 id="traders-title" lang={lang} className="sr-only">
					{t("optionsTraders.traderList")}
				</h2>
				{total === 0 ? (
					<>
						{/* The card below states the rule, so only the stale-data notice stays above it. */}
						{staleSince ? (
							<p
								lang={lang}
								className="text-muted-foreground text-xs leading-relaxed"
							>
								<NoNewPosts since={staleSince} />
							</p>
						) : null}
						<Empty lang={lang} className="trader-surface">
							<EmptyHeader>
								<EmptyTitle>{t("optionsTraders.noListedTitle")}</EmptyTitle>
								<EmptyDescription>
									{t("optionsTraders.noListedDescription", {
										min: MIN_TRADER_POSTS,
									})}
								</EmptyDescription>
							</EmptyHeader>
							<EmptyContent>
								<AppLink
									to="/options-traders/x"
									className={buttonVariants({ variant: "outline" })}
								>
									{t("optionsTraders.seeLatestPosts")}
								</AppLink>
							</EmptyContent>
						</Empty>
					</>
				) : (
					<>
						<noscript>
							<style>
								{
									".trader-list-page .feed-filters, .trader-list-page [data-trader-controls] > button { display: none }"
								}
							</style>
							<p lang={lang} className="text-muted-foreground text-sm">
								{t("optionsTraders.noscriptTraders", { count: TRADER_STEP })}
							</p>
						</noscript>
						<TraderFilterBar
							list={list}
							filters={filters}
							facets={facets}
							onChange={change}
						/>
						{rule}
						<p
							role="status"
							aria-live="polite"
							aria-atomic="true"
							lang={lang}
							className="-mt-3 text-muted-foreground text-xs empty:hidden"
						>
							{filtered && selected.length > 0
								? t("optionsTraders.tradersShown", {
										shown: selected.length,
										count: total,
									})
								: ""}
						</p>
						{shown.length > 0 ? (
							<ol
								aria-label={t("optionsTraders.traderList")}
								// biome-ignore lint/a11y/noRedundantRoles: Safari drops the list role of a list styled list-style: none.
								role="list"
								className="flex min-w-0 flex-col gap-4"
							>
								{shown.map((trader) => (
									<TraderItem key={trader.handle} trader={trader} />
								))}
							</ol>
						) : (
							<Empty lang={lang} className="trader-surface">
								<EmptyHeader>
									<EmptyTitle>{t("optionsTraders.noTradersTitle")}</EmptyTitle>
									<EmptyDescription>
										{t("optionsTraders.noTradersDescription")}
									</EmptyDescription>
								</EmptyHeader>
								<ActionButton onClick={() => change(DEFAULT_TRADER_FILTERS)}>
									{t("optionsTraders.clearFilters")}
								</ActionButton>
							</Empty>
						)}
						{more > 0 ? (
							<div data-trader-controls>
								<ActionButton
									lang={lang}
									onClick={() => setLimit((current) => current + TRADER_STEP)}
								>
									{more === 1
										? t("optionsTraders.showOneMoreTrader")
										: t("optionsTraders.showMoreTraders", { count: more })}
								</ActionButton>
							</div>
						) : null}
					</>
				)}
			</section>

			<section
				id="method"
				aria-labelledby="method-title"
				className="trader-section"
			>
				<h2 id="method-title" className="trader-section-title">
					How this list is built
				</h2>
				<FreshnessPanel
					freshness={list.freshness}
					dates={[
						...(list.freshness.dataSyncedAt
							? [{ label: "Last read", at: list.freshness.dataSyncedAt }]
							: []),
						{ label: "Posts through", at: list.postsThrough },
						{ label: "Metrics checked", range: list.metricsChecked },
						...(list.freshness.sourceUpdatedAt
							? [
									{
										label: "Source updated",
										at: list.freshness.sourceUpdatedAt,
									},
								]
							: []),
					]}
				>
					These dates describe the posts behind this list, across all languages.
				</FreshnessPanel>
				<div className="grid gap-4 md:grid-cols-3">
					{[
						{
							title: "Who is listed",
							body: `Every X account with at least ${MIN_TRADER_POSTS} public posts filed under Options Flow in the last 21 days, from the same posts as the feed. Their posts on technicals or fundamentals don't count and aren't shown here. Replies, hidden rows and posts that don't match their X link are left out.`,
						},
						{
							title: "What the numbers mean",
							body: "Every number counts their Options Flow posts in this window only. Best post is the most views one of those posts drew: views measure attention, not trading returns, and inclusion is not an endorsement. Topics, tickers and kinds of trade are filed by our collection and can be wrong.",
						},
						{
							title: "Where the data comes from",
							body: "TradingFlow collects public X posts by automated search; Tradely reads them from one database and checks each against its own link.",
						},
					].map((step) => (
						<article key={step.title} className="trader-surface p-6">
							<h3 className="font-semibold text-lg">{step.title}</h3>
							<p className="mt-2 text-muted-foreground text-sm leading-relaxed">
								{step.body}
							</p>
						</article>
					))}
				</div>
			</section>

			<Disclaimer />
		</main>
	);
}

/** The kind chips, the name search and the order, over the list. */
function TraderFilterBar({
	list,
	filters,
	facets,
	onChange,
}: {
	list: TraderList;
	filters: TraderFilters;
	facets: ReturnType<typeof kindFacets>;
	onChange: (next: TraderFilters) => void;
}) {
	const { t, lang } = useUiText();
	return (
		<div data-trader-controls className="feed-filters">
			<ChipRow
				label={t("optionsTraders.kind")}
				footer={
					filters.kind === "all" ? (
						<p role="status" className="sr-only" />
					) : (
						<p
							role="status"
							className="mt-2 max-w-[70ch] text-muted-foreground text-sm leading-snug"
						>
							<KindMeaning kind={filters.kind} />
						</p>
					)
				}
			>
				<Chip
					pressed={filters.kind === "all"}
					count={facets.all}
					onClick={() => onChange({ ...filters, kind: "all" })}
				>
					{t("optionsTraders.topicAll")}
				</Chip>
				{/* A kind no listed trader has (after the search) is left out, except the one in use. */}
				{facets.values
					.filter(({ value, count }) => count > 0 || filters.kind === value)
					.map(({ value, count }) => (
						<Chip
							key={value}
							pressed={filters.kind === value}
							count={count}
							onClick={() => onChange({ ...filters, kind: value })}
						>
							{t(KIND_TEXT[value].label)}
						</Chip>
					))}
			</ChipRow>
			<div className="trader-list-controls">
				<SearchField
					label={t("optionsTraders.findTrader")}
					placeholder={
						list.traders.length === 1
							? t("optionsTraders.searchTradersOne")
							: t("optionsTraders.searchTraders", {
									count: list.traders.length,
								})
					}
					value={filters.query}
					lang={lang}
					onChange={(query) => onChange({ ...filters, query })}
				/>
				<FilterSelect
					label={t("optionsTraders.sort")}
					lang={lang}
					value={filters.sort}
					options={[
						{ value: "views", label: t("optionsTraders.sortViews"), lang },
						{ value: "posts", label: t("optionsTraders.sortPosts"), lang },
						{ value: "latest", label: t("optionsTraders.sortLatest"), lang },
					]}
					onChange={(sort) =>
						onChange({
							...filters,
							sort: sort === "posts" || sort === "latest" ? sort : "views",
						})
					}
				/>
			</div>
		</div>
	);
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className="min-w-0">
			<dt className="font-mono text-muted-foreground text-xs">{label}</dt>
			<dd className="mt-0.5 font-medium text-sm [overflow-wrap:anywhere]">
				{children}
			</dd>
		</div>
	);
}

type PostsState =
	| { status: "idle" }
	| { status: "loading" }
	| { status: "error" }
	| { status: "ready"; posts: FeedPost[] };

/** A listed trader's posts from the feed API; none when a newer read no longer lists them. */
async function fetchTraderPosts(
	handle: string,
	locale: Locale,
): Promise<FeedPost[]> {
	const response = await fetch(
		`/api/options-traders?trader=${encodeURIComponent(handle)}&lang=${locale}`,
		{ headers: { Accept: "application/json" } },
	);
	if (response.status === 404) return [];
	if (!response.ok) throw new Error(`Trader posts answered ${response.status}`);
	const body = (await response.json()) as Partial<TraderPostsResponse>;
	if (!Array.isArray(body.posts)) throw new Error("Trader posts unreadable");
	return body.posts;
}

/** One trader: who they are, what their posts here add up to, and their posts once opened. */
function TraderItem({ trader }: { trader: ListedTrader }) {
	const { capture } = useAnalytics();
	const { t, lang } = useUiText();
	const formatDay = useFormatDay();
	const languageName = useLanguageName();
	const [open, setOpen] = useState(false);
	const [posts, setPosts] = useState<PostsState>({ status: "idle" });
	const { locale } = useI18n();
	const id = `trader-${trader.handle.toLowerCase()}`;

	function load() {
		setPosts({ status: "loading" });
		fetchTraderPosts(trader.handle, locale).then(
			(loaded) => setPosts({ status: "ready", posts: loaded }),
			() => setPosts({ status: "error" }),
		);
	}

	// The posts came with the other language's translations.
	const loadedIn = useRef(locale);
	// biome-ignore lint/correctness/useExhaustiveDependencies: only a change of language asks again.
	useEffect(() => {
		if (loadedIn.current === locale) return;
		loadedIn.current = locale;
		if (open) load();
		else setPosts({ status: "idle" });
	}, [locale]);

	function toggle() {
		setOpen(!open);
		if (!open && (posts.status === "idle" || posts.status === "error")) load();
	}

	return (
		<li className="min-w-0">
			<article
				aria-labelledby={`${id}-name`}
				className="trader-surface trader-card"
			>
				<div className="trader-card-head">
					<TraderAvatar profile={trader} size={48} />
					<div className="min-w-0 flex-1">
						<h3
							id={`${id}-name`}
							className="font-semibold text-base leading-snug [overflow-wrap:anywhere]"
						>
							{trader.name}
						</h3>
						<p className="mt-0.5 font-mono text-muted-foreground text-xs [overflow-wrap:anywhere]">
							@{trader.handle}
						</p>
					</div>
				</div>
				<dl lang={lang} className="trader-card-stats">
					<Stat label={t("optionsTraders.statPosts")}>
						<span className="font-mono tabular-nums">{trader.postCount}</span>
					</Stat>
					<Stat label={t("optionsTraders.statLatest")}>
						<time dateTime={trader.latestPostedAt}>
							{formatDay(trader.latestPostedAt)}
						</time>
					</Stat>
					<Stat label={t("optionsTraders.statBest")}>
						{trader.topViews === null
							? t("optionsTraders.notRecorded")
							: t("optionsTraders.bestViews", {
									count: formatCompact(trader.topViews),
								})}
					</Stat>
					<Stat label={t("optionsTraders.statTickers")}>
						{trader.tickers.length > 0 ? (
							<span lang="en" className="font-mono">
								{trader.tickers.join(" · ")}
							</span>
						) : (
							t("optionsTraders.noneFiled")
						)}
					</Stat>
					<Stat label={t("optionsTraders.statKind")}>
						{trader.kind
							? t(KIND_TEXT[trader.kind].label)
							: t("optionsTraders.noneFiled")}
					</Stat>
					<Stat label={t("optionsTraders.statLanguages")}>
						{trader.languages.map(languageName).join(lang ? "、" : ", ")}
					</Stat>
				</dl>
				<div data-trader-controls className="trader-card-actions">
					<ActionButton
						lang={lang}
						aria-expanded={open}
						aria-controls={`${id}-posts`}
						onClick={toggle}
					>
						{open
							? t("optionsTraders.hidePosts")
							: t("optionsTraders.showPosts", { count: trader.postCount })}
						<ChevronDownIcon
							aria-hidden="true"
							size={16}
							className={cn(
								"ms-1 transition-transform duration-150 motion-reduce:transition-none",
								open && "rotate-180",
							)}
						/>
					</ActionButton>
					<a
						href={traderUrl(trader)}
						target="_blank"
						rel="noopener noreferrer"
						className={buttonVariants({ variant: "outline" })}
						onClick={() =>
							capture("options_profile_opened", {
								surface: "options_traders",
								placement: "traders_page",
								platform: "x",
								handle: trader.handle,
							})
						}
					>
						<span lang={lang}>{t("optionsTraders.followOnX")}</span>
						<ArrowUpRightIcon aria-hidden="true" size={14} className="ms-1" />
						<span lang={lang} className="sr-only">
							{" "}
							{t("optionsTraders.opensXProfile")}
						</span>
					</a>
				</div>
				<div id={`${id}-posts`} hidden={!open} className="trader-card-posts">
					{open ? (
						<TraderPosts trader={trader} posts={posts} onRetry={load} />
					) : null}
				</div>
			</article>
		</li>
	);
}

function TraderPosts({
	trader,
	posts,
	onRetry,
}: {
	trader: ListedTrader;
	posts: PostsState;
	onRetry: () => void;
}) {
	const { t, lang } = useUiText();
	const [limit, setLimit] = useState(TRADER_POSTS_STEP);
	if (posts.status === "idle" || posts.status === "loading") {
		return (
			<p role="status" lang={lang} className="text-muted-foreground text-sm">
				{t("optionsTraders.loadingPosts")}
			</p>
		);
	}
	if (posts.status === "error") {
		return (
			<div role="alert" lang={lang} className="flex flex-col items-start gap-3">
				<p className="text-sm">{t("optionsTraders.postsFailed")}</p>
				<div data-trader-controls>
					<ActionButton onClick={onRetry}>
						{t("optionsTraders.tryAgain")}
					</ActionButton>
				</div>
			</div>
		);
	}
	if (posts.posts.length === 0) {
		return (
			<p role="status" lang={lang} className="text-muted-foreground text-sm">
				{t("optionsTraders.postsLeft")}
			</p>
		);
	}
	const shown = posts.posts.slice(0, limit);
	const more = Math.min(TRADER_POSTS_STEP, posts.posts.length - shown.length);
	return (
		<>
			<ol
				aria-label={t("optionsTraders.postsBy", { name: trader.name })}
				// biome-ignore lint/a11y/noRedundantRoles: Safari drops the list role of a list styled list-style: none.
				role="list"
				className="trader-card-post-list"
			>
				{shown.map((post, index) => (
					<li key={post.id} className="min-w-0">
						<XPostCard
							post={post}
							author={trader}
							position={index + 1}
							placement="traders_page"
						/>
					</li>
				))}
			</ol>
			{more > 0 ? (
				<div data-trader-controls>
					<ActionButton
						lang={lang}
						onClick={() => setLimit((current) => current + TRADER_POSTS_STEP)}
					>
						{more === 1
							? t("optionsTraders.showOneMorePost")
							: t("optionsTraders.showMorePosts", { count: more })}
					</ActionButton>
				</div>
			) : null}
		</>
	);
}
