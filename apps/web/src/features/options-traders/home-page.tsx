import { buttonVariants } from "@tradely/ui/components/button";
import { cn } from "@tradely/ui/lib/utils";
import { ArrowUpRightIcon, XIcon } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";

import { useAnalytics } from "@/analytics/context";
import { AppLink } from "@/components/app-link";
import type { MessageKey } from "@/i18n/messages";
import { useI18n } from "@/i18n/provider";
import { getHomeSelection } from "@/server/options-traders";
import { SourceLogo } from "./brand-icons";
import { ActionButton } from "./controls";
import { useFormatDay } from "./feed-ui";
import {
	HOME_SCOPES,
	HOME_SOURCES,
	type HomeCard,
	type HomePage as HomeContent,
	type HomePageData,
	type HomePerson,
	type HomePick,
	type HomeScope,
	type HomeSelection,
	type HomeSort,
	type HomeSource,
	MIN_HOME_POSTS,
	selectVoices,
	type TickerRow,
	VOICE_STEP,
	type Voice,
} from "./home-model";
import { formatCompact, type TraderPlatform } from "./model";
import { PostGrid } from "./post-grid";
import { RedditPostCard } from "./reddit-feed";
import {
	Disclaimer,
	FreshnessPanel,
	NoNewPosts,
	noNewPostsSince,
	SourceUnavailableNotice,
} from "./snapshot-ui";
import { TickerTags } from "./ticker-tags";
import { TraderAvatar } from "./trader-avatar";
import { useReloadForLanguage } from "./translated-text";
import { useUiText } from "./ui-text";
import { XPostCard } from "./x-post-card";
import { YouTubeVideoCard } from "./youtube-feed";

const SOURCES: Record<
	HomeSource,
	{
		name: string;
		platform: TraderPlatform;
		feed:
			| "/options-traders/x"
			| "/options-traders/youtube"
			| "/options-traders/reddit";
	}
> = {
	x: { name: "X", platform: "x.com", feed: "/options-traders/x" },
	youtube: {
		name: "YouTube",
		platform: "youtube.com",
		feed: "/options-traders/youtube",
	},
	reddit: {
		name: "Reddit",
		platform: "reddit.com",
		feed: "/options-traders/reddit",
	},
};
const SORTS: readonly { value: HomeSort; label: MessageKey }[] = [
	{ value: "reach", label: "traderHome.sortReach" },
	{ value: "posts", label: "traderHome.sortPosts" },
	{ value: "latest", label: "traderHome.sortLatest" },
];
/** Tickers a row of the list shows; the rest are counted. */
const ROW_TICKERS = 3;
const PANEL_TICKERS = 8;

const reachKey = (source: HomeSource): MessageKey =>
	source === "reddit" ? "traderHome.upvotes" : "traderHome.views";

const shownHandle = ({ source, handle, name }: HomePerson) =>
	source === "x"
		? `@${handle}`
		: source === "reddit"
			? "Reddit"
			: // A channel's stored id is only worth reading when it is a handle, not a UC… code.
				/^@/.test(handle) && handle !== name
				? handle
				: "YouTube";

function personTitle(person: HomePerson) {
	return person.source === "reddit" ? `u/${person.name}` : person.name;
}

export function HomePage({ data }: { data: HomePageData }) {
	const { t, lang } = useUiText();
	if (data.state === "ready") return <TraderHome page={data.snapshot} />;
	return (
		<main className="page-shell options-traders-page">
			<header lang={lang} className="home-intro">
				<h1>{t("traderHome.title")}</h1>
				<p>{t("traderHome.leadPlain")}</p>
			</header>
			<div lang="en" className="flex flex-col gap-6">
				<SourceUnavailableNotice state={data.state} />
				<Disclaimer />
			</div>
		</main>
	);
}

type Posts =
	| { status: "ready"; selection: HomeSelection }
	| { status: "loading"; selection: HomeSelection }
	| { status: "error"; selection: HomeSelection };

/** The posts for a source and a pick. The last ones stay up, dimmed, until the new ones arrive. */
function useSelection(
	page: HomeContent,
	scope: HomeScope,
	pick: HomePick | null,
) {
	const first = useMemo<Posts>(
		() => ({
			status: "ready",
			selection: { posts: page.posts, ticker: null },
		}),
		[page.posts],
	);
	const [posts, setPosts] = useState<Posts>(first);
	const [attempt, setAttempt] = useState(0);
	// biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` asks again after a failure.
	useEffect(() => {
		if (scope === "all" && !pick) {
			setPosts(first);
			return;
		}
		let current = true;
		setPosts((last) => ({ ...last, status: "loading" }));
		getHomeSelection({ data: { scope, pick } }).then(
			(selection) => current && setPosts({ status: "ready", selection }),
			() =>
				current &&
				setPosts({ status: "error", selection: { posts: [], ticker: null } }),
		);
		return () => {
			current = false;
		};
	}, [first, scope, pick, attempt]);
	return { posts, retry: () => setAttempt((value) => value + 1) };
}

function TraderHome({ page }: { page: HomeContent }) {
	const { t, lang } = useUiText();
	const { capture } = useAnalytics();
	const formatDay = useFormatDay();
	const [scope, setScope] = useState<HomeScope>("all");
	const [sort, setSort] = useState<HomeSort>("reach");
	const [pick, setPick] = useState<HomePick | null>(null);
	const [limit, setLimit] = useState(VOICE_STEP);
	const panel = useRef<HTMLElement>(null);
	useReloadForLanguage();
	const { posts, retry } = useSelection(page, scope, pick);

	const symbol = pick?.kind === "ticker" ? pick.symbol : null;
	const person =
		pick?.kind === "person"
			? page.voices.find((voice) => voice.key === pick.key)
			: undefined;
	const voices = useMemo(
		() => selectVoices(page.voices, scope, symbol, sort),
		[page.voices, scope, symbol, sort],
	);
	const staleSince = noNewPostsSince(page.freshness, page.to);

	function choose(next: HomePick | null) {
		setPick(next);
		setLimit(VOICE_STEP);
	}
	function filtered(filter: "source" | "trader" | "ticker", value: string) {
		capture("options_list_filtered", {
			surface: "home",
			filter,
			value,
			matching_posts: page.totals[scope].posts,
		});
	}
	function pickPerson(voice: Voice) {
		if (pick?.kind === "person" && pick.key === voice.key) {
			setPick(null);
			return;
		}
		// Keeps the list as long as it was, so the row stays under the pointer.
		setPick({ kind: "person", key: voice.key });
		filtered("trader", voice.key);
		// Stacked on a small screen, the card opens below the list, out of sight.
		requestAnimationFrame(() => {
			const top = panel.current?.getBoundingClientRect().top ?? 0;
			if (top > window.innerHeight - 120 || top < -40) {
				panel.current?.scrollIntoView({
					block: "start",
					behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
						.matches
						? "auto"
						: "smooth",
				});
			}
		});
	}
	function pickTicker(next: string) {
		if (symbol === next) {
			choose(null);
			return;
		}
		choose({ kind: "ticker", symbol: next });
		filtered("ticker", next);
	}

	const postTitle = person
		? t("traderHome.latestPerson", { name: personTitle(person) })
		: symbol
			? t("traderHome.latestTicker", { ticker: symbol })
			: t("traderHome.latestTitle");

	return (
		<main className="page-shell options-traders-page home-page">
			<header lang={lang} className="home-intro">
				<h1>{t("traderHome.title")}</h1>
				<p>
					{t("traderHome.lead", {
						people: page.totals.all.people.toLocaleString("en-US"),
						posts: page.totals.all.posts.toLocaleString("en-US"),
						date: formatDay(page.to),
					})}
				</p>
				{staleSince ? <NoNewPosts since={staleSince} /> : null}
				<div className="home-intro-actions">
					<fieldset className="ot-switch source-switch" data-trader-controls>
						<legend className="sr-only">{t("traderHome.sources")}</legend>
						{HOME_SCOPES.map((value) => (
							<button
								key={value}
								type="button"
								aria-pressed={scope === value}
								className="ot-switch-item"
								onClick={() => {
									if (scope === value) return;
									setScope(value);
									choose(null);
									filtered("source", value);
								}}
							>
								{value === "all" ? (
									t("traderHome.all")
								) : (
									<>
										<SourceLogo platform={SOURCES[value].platform} size={20} />
										{SOURCES[value].name}
									</>
								)}
							</button>
						))}
					</fieldset>
					<AppLink
						to="/connector"
						className={buttonVariants({ variant: "outline" })}
					>
						{t("traderHome.askAssistant")}
					</AppLink>
				</div>
			</header>

			<div className="home-columns">
				<section
					aria-labelledby="home-list-title"
					className="trader-surface home-panel"
				>
					<div lang={lang} className="home-panel-head">
						<h2 id="home-list-title">
							{symbol
								? t("traderHome.listTitleTicker", { ticker: symbol })
								: t("traderHome.listTitle")}
						</h2>
						{symbol ? (
							<ActionButton size="sm" onClick={() => choose(null)}>
								{t("traderHome.showAll")}
							</ActionButton>
						) : null}
						<fieldset className="home-sort" data-trader-controls>
							<legend className="sr-only">{t("traderHome.sort")}</legend>
							{SORTS.map(({ value, label }) => (
								<button
									key={value}
									type="button"
									aria-pressed={sort === value}
									onClick={() => setSort(value)}
								>
									{t(label)}
								</button>
							))}
						</fieldset>
					</div>
					{voices.length > 0 ? (
						<VoiceTable
							voices={voices.slice(0, limit)}
							pick={pick}
							onPerson={pickPerson}
							onTicker={pickTicker}
						/>
					) : (
						<p lang={lang} className="home-note py-8 text-sm">
							{symbol
								? t("traderHome.listEmpty", { ticker: symbol })
								: t("traderHome.noPosts")}
						</p>
					)}
					<div lang={lang} className="home-panel-foot">
						{voices.length > limit ? (
							<ActionButton
								size="sm"
								onClick={() => setLimit((current) => current + VOICE_STEP)}
							>
								{t("traderHome.showMore", {
									count: Math.min(VOICE_STEP, voices.length - limit),
								})}
							</ActionButton>
						) : null}
						<p>{t("traderHome.listNote")}</p>
					</div>
				</section>

				<aside ref={panel} className="trader-surface home-panel scroll-mt-24">
					{person ? (
						<PersonPanel
							voice={person}
							onClose={() => setPick(null)}
							onTicker={pickTicker}
						/>
					) : (
						<TickerPanel
							rows={page.tickers[scope]}
							total={page.totals[scope].people}
							showSources={scope === "all"}
							symbol={symbol}
							// A ticker from a trader's row may not be among the most named.
							extra={posts.selection.ticker}
							onTicker={pickTicker}
						/>
					)}
				</aside>
			</div>

			<section
				aria-labelledby="home-posts-title"
				aria-busy={posts.status === "loading"}
				className="flex flex-col gap-4"
			>
				<div lang={lang} className="home-posts-head">
					<h2 id="home-posts-title">{postTitle}</h2>
					<p>
						{t("traderHome.allPosts")}{" "}
						{HOME_SOURCES.map((source) => (
							<AppLink
								key={source}
								to={SOURCES[source].feed}
								className="trader-link ms-2 font-medium text-foreground underline"
							>
								{SOURCES[source].name}
							</AppLink>
						))}
					</p>
				</div>
				{posts.status === "error" ? (
					<div
						role="alert"
						lang={lang}
						className="flex flex-col items-start gap-3 text-sm"
					>
						<p>{t("traderHome.postsFailed")}</p>
						<ActionButton onClick={retry}>
							{t("optionsTraders.tryAgain")}
						</ActionButton>
					</div>
				) : posts.selection.posts.length > 0 ? (
					<div
						className={cn(
							"transition-opacity motion-reduce:transition-none",
							posts.status === "loading" && "opacity-50",
						)}
					>
						<PostGrid
							label={postTitle}
							layoutKey={posts.selection.posts
								.map(({ post }) => post.id)
								.join(" ")}
						>
							{posts.selection.posts.map((item, index) => (
								// The grid places each card with its own style, before hydration too.
								<li
									key={`${item.source}:${item.post.id}`}
									className="min-w-0"
									suppressHydrationWarning
								>
									<Card item={item} position={index + 1} />
								</li>
							))}
						</PostGrid>
					</div>
				) : (
					<p lang={lang} className="text-muted-foreground text-sm">
						{t("traderHome.noPosts")}
					</p>
				)}
			</section>

			<section
				id="method"
				aria-labelledby="method-title"
				className="trader-section"
			>
				<h2 id="method-title" lang={lang} className="trader-section-title">
					{t("traderHome.methodTitle")}
				</h2>
				<div lang={lang} className="grid gap-4 md:grid-cols-3">
					<Method title={t("traderHome.methodWho")}>
						{t("traderHome.methodWhoBody", {
							x: MIN_HOME_POSTS.x,
							other: MIN_HOME_POSTS.youtube,
						})}
					</Method>
					<Method title={t("traderHome.methodRank")}>
						{t("traderHome.methodRankBody")}
					</Method>
					<Method title={t("traderHome.methodShare")}>
						{t("traderHome.methodShareBody")}
					</Method>
				</div>
				<p lang={lang} className="text-sm">
					<AppLink
						to="/options-traders/traders"
						className="trader-link font-medium underline underline-offset-4"
					>
						{t("traderHome.allX")}
					</AppLink>
				</p>
				<div lang="en">
					<FreshnessPanel
						freshness={page.freshness}
						dates={[
							...(page.freshness.dataSyncedAt
								? [{ label: "Last read", at: page.freshness.dataSyncedAt }]
								: []),
							{ label: "Posts through", at: page.to },
						]}
					>
						Tradely collects public posts and videos by automated search and
						checks each against its own link. These dates describe all three
						sources.
					</FreshnessPanel>
				</div>
			</section>

			<div lang="en">
				<Disclaimer />
			</div>
		</main>
	);
}

function Method({ title, children }: { title: string; children: ReactNode }) {
	return (
		<article className="trader-surface p-6">
			<h3 className="font-semibold text-lg">{title}</h3>
			<p className="mt-2 text-muted-foreground text-sm leading-relaxed">
				{children}
			</p>
		</article>
	);
}

function Card({ item, position }: { item: HomeCard; position: number }) {
	const { locale } = useI18n();
	if (item.source === "x") {
		return (
			<XPostCard
				post={item.post}
				author={item.author}
				position={position}
				placement="home"
			/>
		);
	}
	if (item.source === "youtube") {
		return (
			<YouTubeVideoCard
				post={item.post}
				avatar={item.author.avatar}
				position={position}
				showSummary={locale === "zh"}
				placement="home"
			/>
		);
	}
	return (
		<RedditPostCard
			post={item.post}
			position={position}
			showSummary={locale === "zh"}
			placement="home"
		/>
	);
}

/** Bullish and bearish posts, or that there were neither. */
function StatedView({ voice }: { voice: Voice }) {
	const { t } = useUiText();
	if (voice.bullish + voice.bearish === 0) {
		return (
			<span className="text-muted-foreground">{t("traderHome.noView")}</span>
		);
	}
	return (
		<>
			{voice.bullish > 0 ? (
				<span className="home-bullish block">
					{t("traderHome.bullish", { count: voice.bullish })}
				</span>
			) : null}
			{voice.bearish > 0 ? (
				<span className="home-bearish block">
					{t("traderHome.bearish", { count: voice.bearish })}
				</span>
			) : null}
		</>
	);
}

function VoiceTable({
	voices,
	pick,
	onPerson,
	onTicker,
}: {
	voices: readonly Voice[];
	pick: HomePick | null;
	onPerson: (voice: Voice) => void;
	onTicker: (symbol: string) => void;
}) {
	const { t, lang } = useUiText();
	const picked = pick?.kind === "ticker" ? pick.symbol : null;
	return (
		<table lang={lang} className="home-table">
			<thead>
				<tr>
					<th scope="col" className="home-col-rank">
						{t("traderHome.rank")}
					</th>
					<th scope="col">{t("traderHome.trader")}</th>
					<th scope="col">{t("traderHome.talksAbout")}</th>
					<th scope="col" className="home-col-wide text-end">
						{t("traderHome.posts")}
					</th>
					<th scope="col" className="home-col-wide text-end">
						{t("traderHome.reach")}
					</th>
					<th scope="col" className="home-col-wide">
						{t("traderHome.statedView")}
					</th>
				</tr>
			</thead>
			<tbody>
				{voices.map((voice) => {
					const on = pick?.kind === "person" && pick.key === voice.key;
					// The picked ticker comes first, so the row shows why it is listed.
					const tickers = [...voice.tickers].sort(
						(a, b) => Number(b[0] === picked) - Number(a[0] === picked),
					);
					const more = tickers.length - ROW_TICKERS;
					return (
						<tr key={voice.key} data-picked={on || undefined}>
							<td className="home-col-rank">
								<span className="inline-flex items-center gap-1.5">
									<SourceLogo
										platform={SOURCES[voice.source].platform}
										size={20}
									/>
									<span aria-hidden="true">{voice.rank}</span>
									<span className="sr-only">
										{t("traderHome.rankIn", {
											rank: voice.rank,
											source: SOURCES[voice.source].name,
										})}
									</span>
								</span>
							</td>
							<th scope="row">
								<button
									type="button"
									aria-pressed={on}
									className="home-pick"
									onClick={() => onPerson(voice)}
								>
									<TraderAvatar profile={voice} size={38} />
									<span className="min-w-0">
										<span dir="auto" className="home-name">
											{personTitle(voice)}
										</span>
										<span className="home-handle">
											<span className="home-only-wide">
												{shownHandle(voice)}
											</span>
											{/* A phone has no room for these columns, so the reach stands here. */}
											<span className="home-only-small">
												{t(reachKey(voice.source), {
													count: formatCompact(voice.reach),
												})}
											</span>
										</span>
									</span>
								</button>
							</th>
							<td>
								<span className="home-chips">
									{tickers.slice(0, ROW_TICKERS).map(([symbol, count]) => (
										<button
											key={symbol}
											type="button"
											aria-pressed={picked === symbol}
											aria-label={t("traderHome.tickerPosts", {
												ticker: symbol,
												count,
											})}
											className="home-chip"
											onClick={() => onTicker(symbol)}
										>
											{symbol}
											<span className="home-chip-count">{count}</span>
										</button>
									))}
									{tickers.length === 0 ? (
										<span className="text-muted-foreground text-xs">
											{t("traderHome.noTickers")}
										</span>
									) : null}
									{more > 0 ? (
										<span className="text-muted-foreground text-xs">
											{t("traderHome.moreTickers", { count: more })}
										</span>
									) : null}
								</span>
							</td>
							<td className="home-col-wide text-end tabular-nums">
								{voice.posts}
							</td>
							<td className="home-col-wide whitespace-nowrap text-end">
								<Reach voice={voice} />
							</td>
							<td className="home-col-wide text-xs leading-relaxed">
								<StatedView voice={voice} />
							</td>
						</tr>
					);
				})}
			</tbody>
		</table>
	);
}

/** The number over its unit, so views and upvotes in one column can't be mistaken for each other. */
function Reach({ voice }: { voice: Voice }) {
	const { t } = useUiText();
	return (
		<>
			<strong className="block font-semibold tabular-nums">
				{formatCompact(voice.reach)}
			</strong>
			<span className="text-muted-foreground text-xs">
				{t(
					voice.source === "reddit"
						? "traderHome.statUpvotes"
						: "traderHome.statViews",
				)}
			</span>
		</>
	);
}

function Bar({ share }: { share: number }) {
	return (
		<span aria-hidden="true" className="feed-bar-track block">
			<span
				className="feed-bar-fill"
				style={{ width: `${Math.max(share * 100, 1)}%` }}
			/>
		</span>
	);
}

function TickerPanel({
	rows,
	total,
	showSources,
	symbol,
	extra,
	onTicker,
}: {
	rows: readonly TickerRow[];
	total: number;
	showSources: boolean;
	symbol: string | null;
	extra: TickerRow | null;
	onTicker: (symbol: string) => void;
}) {
	const { t, lang } = useUiText();
	const shown =
		extra &&
		extra.symbol === symbol &&
		!rows.some((row) => row.symbol === extra.symbol)
			? [extra, ...rows]
			: rows;
	return (
		<>
			<div lang={lang} className="home-panel-head">
				<h2>{t("traderHome.tickersTitle")}</h2>
			</div>
			<ol
				// biome-ignore lint/a11y/noRedundantRoles: Safari drops the list role of a list styled list-style: none.
				role="list"
			>
				{shown.map((row) => {
					const on = row.symbol === symbol;
					const share = total > 0 ? row.people / total : 0;
					const percent = `${share < 0.01 ? "<1" : Math.round(share * 100)}%`;
					return (
						<li
							key={row.symbol}
							className="home-ticker"
							data-picked={on || undefined}
						>
							<div className="home-ticker-row">
								<TickerTags
									tickers={[row.symbol]}
									labels={[]}
									className="home-ticker-tag"
								/>
								<button
									type="button"
									lang={lang}
									aria-expanded={on}
									aria-label={t("traderHome.tickerOpen", {
										ticker: row.symbol,
										share: percent,
										count: row.people,
										total,
									})}
									className="home-ticker-button"
									onClick={() => onTicker(row.symbol)}
								>
									<span className="min-w-0 flex-1">
										<span className="mb-1.5 flex justify-between gap-2 text-xs">
											<strong className="text-sm">{percent}</strong>
											<span className="whitespace-nowrap text-muted-foreground">
												{t("traderHome.tickerPeople", {
													count: row.people,
													total,
												})}
											</span>
										</span>
										<Bar share={share} />
									</span>
									<span className="home-faces">
										{row.top.slice(0, 3).map((person) => (
											<TraderAvatar
												key={person.key}
												profile={person}
												size={26}
											/>
										))}
									</span>
								</button>
							</div>
							{on ? (
								<div lang={lang} className="home-ticker-detail">
									<p>
										{t("traderHome.tickerSplit", {
											bullish: row.bullish,
											bearish: row.bearish,
											rest: row.posts - row.bullish - row.bearish,
										})}
									</p>
									{showSources ? (
										<p className="text-muted-foreground">
											{t("traderHome.tickerSources", row.bySource)}
										</p>
									) : null}
									<p className="mt-2 text-muted-foreground">
										{t("traderHome.tickerTop", { ticker: row.symbol })}
									</p>
									<ul className="home-ticker-people">
										{row.top.map((person) => (
											<li key={person.key}>
												<ProfileLink person={person} />
											</li>
										))}
									</ul>
									<AppLink
										to="/tickers/$symbol"
										params={{ symbol: row.symbol }}
										className="trader-link mt-2 font-medium underline underline-offset-4"
									>
										{t("traderHome.tickerPage", { ticker: row.symbol })}
									</AppLink>
								</div>
							) : null}
						</li>
					);
				})}
			</ol>
			<div lang={lang} className="home-panel-foot">
				<p>{t("traderHome.quotes")}</p>
			</div>
		</>
	);
}

function ProfileLink({ person }: { person: HomePerson }) {
	const { capture } = useAnalytics();
	const { lang, t } = useUiText();
	const body = (
		<>
			<TraderAvatar profile={person} size={30} />
			<span dir="auto" className="truncate">
				{personTitle(person)}
			</span>
			<SourceLogo platform={SOURCES[person.source].platform} size={18} />
		</>
	);
	if (!person.url) return <span className="home-person">{body}</span>;
	return (
		<a
			href={person.url}
			target="_blank"
			rel="noopener noreferrer"
			className="home-person"
			onClick={() =>
				capture("options_profile_opened", {
					surface: "home",
					placement: "home",
					platform: person.source,
					handle: person.handle,
				})
			}
		>
			{body}
			<span lang={lang} className="sr-only">
				{t("traderHome.openProfile", { source: SOURCES[person.source].name })}
			</span>
		</a>
	);
}

/** One picked trader: their week in numbers and every ticker they named. */
function PersonPanel({
	voice,
	onClose,
	onTicker,
}: {
	voice: Voice;
	onClose: () => void;
	onTicker: (symbol: string) => void;
}) {
	const { t, lang } = useUiText();
	const { capture } = useAnalytics();
	const source = SOURCES[voice.source];
	const name = personTitle(voice);
	const most = voice.tickers[0]?.[1] ?? 1;
	return (
		<div lang={lang}>
			<div className="home-person-head">
				<TraderAvatar profile={voice} size={60} />
				<div className="min-w-0 flex-1">
					<h2 dir="auto" className="[overflow-wrap:anywhere]">
						{name}
					</h2>
					<p className="mt-1 flex items-center gap-1.5 text-muted-foreground text-xs">
						<SourceLogo platform={source.platform} size={18} />
						{t("traderHome.rankIn", { rank: voice.rank, source: source.name })}
					</p>
					{voice.url ? (
						<a
							href={voice.url}
							target="_blank"
							rel="noopener noreferrer"
							className="trader-link mt-1 inline-flex items-center gap-1 font-medium text-sm"
							onClick={() =>
								capture("options_profile_opened", {
									surface: "home",
									placement: "home",
									platform: voice.source,
									handle: voice.handle,
									rank: voice.rank,
								})
							}
						>
							{t("traderHome.openProfile", { source: source.name })}
							<ArrowUpRightIcon aria-hidden="true" size={14} />
						</a>
					) : (
						<p className="mt-1 text-sm">{t("traderHome.noProfile")}</p>
					)}
				</div>
				<button
					type="button"
					aria-label={t("traderHome.closeTrader")}
					className="home-close"
					onClick={onClose}
				>
					<XIcon aria-hidden="true" size={18} />
				</button>
			</div>
			<dl className="home-stats">
				{[
					{ label: t("traderHome.statPosts"), value: String(voice.posts) },
					{
						label: t(
							voice.source === "reddit"
								? "traderHome.statUpvotes"
								: "traderHome.statViews",
						),
						value: formatCompact(voice.reach),
					},
					{
						label: t("traderHome.statTickers"),
						value: String(voice.tickers.length),
					},
				].map(({ label, value }) => (
					<div key={label} className="flex flex-col-reverse">
						<dt className="text-muted-foreground text-xs">{label}</dt>
						<dd className="font-semibold text-2xl tabular-nums">{value}</dd>
					</div>
				))}
			</dl>
			<div className="flex flex-wrap gap-x-4 px-[18px] pt-3 text-sm">
				<StatedView voice={voice} />
			</div>
			<h3 className="px-[18px] pt-4 pb-1 font-semibold text-sm">
				{t("traderHome.personTickers", { name })}
			</h3>
			<ol
				// biome-ignore lint/a11y/noRedundantRoles: Safari drops the list role of a list styled list-style: none.
				role="list"
				className="pb-3"
			>
				{voice.tickers.slice(0, PANEL_TICKERS).map(([symbol, count]) => (
					<li key={symbol} className="home-ticker-row">
						<TickerTags
							tickers={[symbol]}
							labels={[]}
							className="home-ticker-tag"
						/>
						<button
							type="button"
							aria-label={t("traderHome.tickerPosts", {
								ticker: symbol,
								count,
							})}
							className="home-ticker-button"
							onClick={() => onTicker(symbol)}
						>
							<span className="min-w-0 flex-1">
								<Bar share={count / most} />
							</span>
							<span className="w-6 text-end text-sm tabular-nums">{count}</span>
						</button>
					</li>
				))}
			</ol>
			{voice.tickers.length === 0 ? (
				<p className="px-[18px] pb-4 text-muted-foreground text-sm">
					{t("traderHome.noTickers")}
				</p>
			) : null}
		</div>
	);
}
