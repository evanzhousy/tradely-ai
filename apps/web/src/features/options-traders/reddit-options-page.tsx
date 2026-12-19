import { useRouter } from "@tanstack/react-router";
import { buttonVariants } from "@tradely/ui/components/button";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "@tradely/ui/components/empty";
import { useEffect, useMemo, useState } from "react";
import { useAnalytics } from "@/analytics/context";
import { AppLink } from "@/components/app-link";
import { EnglishOnlyNote } from "@/components/english-only-note";
import { PageIntro } from "@/components/page-intro";
import { useI18n } from "@/i18n/provider";
import { ActionButton, FilterSelect } from "./controls";
import { Chip, ChipRow, formatRange, NoScriptNote } from "./feed-ui";
import { type PageData, TOPIC_FILTERS } from "./model";
import { RedditPostCard, SubredditPanel } from "./reddit-feed";
import {
	DEFAULT_REDDIT_FILTERS,
	type RedditFilters,
	type RedditPost,
	type RedditSnapshot,
	selectRedditPosts,
	subredditCounts,
} from "./reddit-model";
import {
	FreshnessPanel,
	isDelayed,
	NoNewPosts,
	noNewPostsSince,
	OpenOptionTrades,
	RemovalContact,
	SourceUnavailableNotice,
} from "./snapshot-ui";
import { TOPIC_LABELS, TopicEmpty, topicCounts } from "./topic-tabs";
import { useUiText } from "./ui-text";

/** Posts the list shows before a reader asks for more, and how many more each time. */
const STEP = 20;

/** The first and last time these posts' numbers were read, or null when none was. */
function readRange(posts: readonly RedditPost[]) {
	const readings = posts.flatMap((post) =>
		post.metricsCapturedAt ? [Date.parse(post.metricsCapturedAt)] : [],
	);
	if (readings.length === 0) return null;
	return {
		from: new Date(Math.min(...readings)).toISOString(),
		to: new Date(Math.max(...readings)).toISOString(),
	};
}

type FilterName = "topic" | "subreddit" | "sort";

/** The filters, with All subreddits when the chosen one has no posts in the chosen topic. */
function withSubredditIn(
	filters: RedditFilters,
	subreddits: readonly { name: string }[],
): RedditFilters {
	return filters.subreddit === "all" ||
		subreddits.some(({ name }) => name === filters.subreddit)
		? filters
		: { ...filters, subreddit: "all" };
}

/** Topic chips, the subreddit and the order, then what the selection holds and when it was read. */
function RedditFilterBar({
	filters,
	onChange,
	counts,
	subreddits,
	selected,
	total,
	staleSince,
}: {
	filters: RedditFilters;
	onChange: (next: RedditFilters, filter: FilterName) => void;
	counts: Record<(typeof TOPIC_FILTERS)[number], number>;
	subreddits: readonly { name: string; count: number }[];
	selected: readonly RedditPost[];
	total: number;
	/** The newest post's time when the list is old, shown as the note's first line. */
	staleSince: string | null;
}) {
	const { t, lang } = useUiText();
	const { locale } = useI18n();
	const range = readRange(selected);
	return (
		<div data-trader-controls className="feed-filters">
			<ChipRow label={t("optionsTraders.topics")}>
				{TOPIC_FILTERS.filter(
					// A topic with no posts here would only lead to an empty list.
					(topic) =>
						topic === "all" || topic === filters.topic || counts[topic] > 0,
				).map((topic) => (
					<Chip
						key={topic}
						pressed={filters.topic === topic}
						count={counts[topic]}
						onClick={() => onChange({ ...filters, topic }, "topic")}
					>
						{t(TOPIC_LABELS[topic])}
					</Chip>
				))}
			</ChipRow>
			<div className="feed-selects">
				<FilterSelect
					inline
					label={t("optionsTraders.subreddit")}
					lang={lang}
					value={filters.subreddit}
					options={[
						{
							value: "all",
							label: t("optionsTraders.allSubreddits", { count: total }),
							lang,
						},
						...subreddits.map(({ name, count }) => ({
							value: name,
							label: `r/${name} (${count})`,
						})),
					]}
					onChange={(subreddit) =>
						onChange({ ...filters, subreddit }, "subreddit")
					}
				/>
				<FilterSelect
					inline
					label={t("optionsTraders.sort")}
					lang={lang}
					value={filters.sort}
					options={[
						{ value: "score", label: t("optionsTraders.sortUpvotes"), lang },
						{ value: "newest", label: t("optionsTraders.sortNewest"), lang },
					]}
					onChange={(sort) =>
						onChange(
							{ ...filters, sort: sort === "newest" ? "newest" : "score" },
							"sort",
						)
					}
				/>
			</div>
			<NoScriptNote count={STEP} />
			<p lang={lang} className="text-muted-foreground text-xs leading-relaxed">
				{staleSince ? <NoNewPosts since={staleSince} /> : null}
				{selected.length === 1
					? t("optionsTraders.postCountOne")
					: t("optionsTraders.postCount", { count: selected.length })}
				{lang ? "" : " "}
				{range
					? t("optionsTraders.redditMetrics", {
							range: formatRange(range.from, range.to, locale),
						})
					: t("optionsTraders.redditMetricsUnread")}
				{locale === "zh" ? t("optionsTraders.summaryNote") : null}
			</p>
		</div>
	);
}

const METHOD = [
	{
		title: "What gets listed",
		body: "Public posts on technicals, fundamentals or options flow that make a claim you can check: a price level, a number from a filing, or a strike and expiry. Profit screenshots and general questions are left out.",
	},
	{
		title: "How the order works",
		body: "Posts sort by upvotes on the date we read them, and you can switch to newest. Upvotes measure attention, not accuracy, and neither listing nor order measures anyone's trading returns.",
	},
	{
		title: "Where the data comes from",
		body: "TradingFlow collects public X and Reddit posts by automated search; Tradely checks each against its own link. We link to the original post, and the Chinese page adds a short summary rather than copying it. Tradely is not affiliated with or endorsed by Reddit.",
	},
];

const NO_POSTS: readonly RedditPost[] = [];

export function RedditOptionsPage({
	data,
}: {
	data: PageData<RedditSnapshot>;
}) {
	const snapshot = data.state === "ready" ? data.snapshot : null;
	const posts = snapshot?.posts ?? NO_POSTS;
	// The server sends the summaries only to a page in Chinese; switching to Chinese here asks again.
	const router = useRouter();
	const wantsSummaries = useI18n().locale === "zh";
	const lacksSummaries = posts.some((post) => post.summary === undefined);
	useEffect(() => {
		if (wantsSummaries && lacksSummaries) void router.invalidate();
	}, [wantsSummaries, lacksSummaries, router]);
	const postsThrough = snapshot?.postsThrough ?? null;
	const staleSince = snapshot
		? noNewPostsSince(snapshot.freshness, postsThrough)
		: null;
	const { capture } = useAnalytics();
	const { t, lang } = useUiText();
	const [filters, setFilters] = useState(DEFAULT_REDDIT_FILTERS);
	const [limit, setLimit] = useState(STEP);
	const subreddits = useMemo(() => subredditCounts(posts), [posts]);
	const inTopic = useMemo(
		() =>
			selectRedditPosts(posts, {
				...DEFAULT_REDDIT_FILTERS,
				topic: filters.topic,
			}),
		[posts, filters.topic],
	);
	// The menu counts within the chosen topic and offers only subreddits with posts in it.
	const topicSubreddits = useMemo(() => subredditCounts(inTopic), [inTopic]);
	// A subreddit leaves the menu when the topic, or a later read, has no posts from it.
	const activeFilters = withSubredditIn(filters, topicSubreddits);
	const selected = useMemo(
		() => selectRedditPosts(posts, activeFilters),
		[posts, activeFilters],
	);
	const counts = useMemo(
		() =>
			topicCounts(
				(topic) => selectRedditPosts(posts, { ...activeFilters, topic }).length,
			),
		[posts, activeFilters],
	);
	const changeFilters = (chosen: RedditFilters, filter: FilterName) => {
		const next = withSubredditIn(
			chosen,
			subredditCounts(
				selectRedditPosts(posts, {
					...DEFAULT_REDDIT_FILTERS,
					topic: chosen.topic,
				}),
			),
		);
		setFilters(next);
		setLimit(STEP);
		capture("options_list_filtered", {
			surface: "options_traders_reddit",
			filter,
			value: next[filter],
			matching_posts: selectRedditPosts(posts, next).length,
		});
	};
	const shown = selected.slice(0, limit);
	const more = Math.min(STEP, selected.length - shown.length);

	return (
		<main lang="en" className="page-shell options-traders-page">
			<EnglishOnlyNote />
			<PageIntro
				eyebrow="Who to read"
				title="Trading posts on Reddit"
				description="Recent Reddit posts on technicals, fundamentals and options flow, each checked against its own link. Sorted by upvotes, which measure attention, not accuracy."
				className="options-traders-intro"
			>
				<div className="flex flex-wrap gap-2 sm:gap-3">
					<AppLink to="/options-traders" className={buttonVariants()}>
						See traders on X
					</AppLink>
					<AppLink
						to="/options-traders/youtube"
						className={buttonVariants({ variant: "outline" })}
					>
						See videos on YouTube
					</AppLink>
					<OpenOptionTrades
						surface="options_traders_reddit"
						variant="outline"
					/>
				</div>
				<p className="text-muted-foreground text-xs leading-relaxed">
					Listing is not an endorsement or financial advice. Option Trades is
					part of TradingFlow, a separate product that needs its own account and
					a free trial or paid plan.
				</p>
			</PageIntro>

			<section
				id="posts"
				aria-label={t("optionsTraders.postsAndSubreddits")}
				className="flex scroll-mt-24 flex-col gap-5"
			>
				{posts.length > 0 ? (
					<>
						<RedditFilterBar
							filters={activeFilters}
							onChange={changeFilters}
							counts={counts}
							subreddits={topicSubreddits}
							selected={selected}
							total={inTopic.length}
							staleSince={staleSince}
						/>
						<div className="feed-layout">
							<div className="flex min-w-0 flex-col gap-4">
								{selected.length === 0 ? (
									<TopicEmpty
										topic={activeFilters.topic}
										className="trader-surface"
									/>
								) : (
									<ol
										aria-label={t("optionsTraders.postList")}
										className="flex min-w-0 flex-col gap-4"
									>
										{shown.map((post, index) => (
											<li
												key={post.id}
												id={`post-${post.id}`}
												className="min-w-0 scroll-mt-24"
											>
												<RedditPostCard
													post={post}
													position={index + 1}
													showSummary={wantsSummaries}
												/>
											</li>
										))}
									</ol>
								)}
								{more > 0 ? (
									<div data-trader-controls>
										<ActionButton
											lang={lang}
											onClick={() => setLimit((current) => current + STEP)}
										>
											{t("optionsTraders.showMorePosts", { count: more })}
										</ActionButton>
									</div>
								) : null}
							</div>
							<aside className="flex min-w-0 flex-col gap-4">
								<SubredditPanel subreddits={subreddits} />
							</aside>
						</div>
					</>
				) : data.state === "ready" ? (
					<Empty className="trader-surface">
						<EmptyHeader>
							<EmptyTitle>No posts listed yet</EmptyTitle>
							<EmptyDescription>
								Posts appear here once they have been reviewed and added.
							</EmptyDescription>
						</EmptyHeader>
					</Empty>
				) : (
					<SourceUnavailableNotice state={data.state} />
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
				{snapshot && (posts.length > 0 || isDelayed(snapshot.freshness)) ? (
					<FreshnessPanel
						freshness={snapshot.freshness}
						dates={[
							...(snapshot.freshness.dataSyncedAt
								? [{ label: "Last read", at: snapshot.freshness.dataSyncedAt }]
								: []),
							{ label: "Posts through", at: postsThrough },
							// The days the listed posts' metrics were read; posts without a reading are left out.
							{ label: "Metrics read", range: readRange(posts) },
						]}
					>
						These dates describe every listed post, whichever filters are on.
					</FreshnessPanel>
				) : null}
				<div className="grid gap-4 md:grid-cols-3">
					{METHOD.map((step) => (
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
					A post can name a strike without being right about it. Tradely's free
					course teaches you how to read one, and TradingFlow's Option Trades
					tape shows the prints behind a claim.
				</p>
				<div className="flex flex-wrap gap-3">
					<AppLink
						to="/courses/tradingflow-foundations"
						className={buttonVariants({ variant: "outline" })}
					>
						Explore the curriculum
					</AppLink>
					<OpenOptionTrades
						surface="options_traders_reddit"
						variant="default"
					/>
				</div>
			</section>

			<p className="text-muted-foreground text-xs leading-relaxed">
				Educational and informational only, not financial advice. See the{" "}
				<AppLink
					to="/risk-disclosure"
					className="trader-link underline underline-offset-4"
				>
					risk disclosure
				</AppLink>
				. <RemovalContact />
			</p>
		</main>
	);
}
