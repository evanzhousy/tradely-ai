import { ArrowUpRightIcon } from "lucide-react";
import type { ReactNode } from "react";

import { useAnalytics } from "@/analytics/context";
import { PlatformIcon } from "./brand-icons";
import { FeedPanel, useFormatDay } from "./feed-ui";
import { formatMetric } from "./model";
import type { RedditPost } from "./reddit-model";
import { TOPIC_LABELS } from "./topic-tabs";
import { useUiText } from "./ui-text";

const SURFACE = "options_traders_reddit";

export const subredditUrl = (name: string) =>
	`https://www.reddit.com/r/${name}/`;
const userUrl = (name: string) => `https://www.reddit.com/user/${name}/`;

/** Summaries are written in Chinese in Tradely Posts; one in another language gets no lang of its own. */
const summaryLang = (summary: string) =>
	/[㐀-鿿]/.test(summary) ? "zh-Hans" : undefined;

/** "Other" is the database's placeholder, not a ticker or a structure a reader can look up. */
const postTags = (post: RedditPost) => [
	...post.tickers.filter((ticker) => ticker !== "Other"),
	...(post.structure && post.structure !== "Other" ? [post.structure] : []),
];

const count = (value: number | null) =>
	value === null ? "–" : formatMetric(value);

function RedditLink({
	href,
	onClick,
	children,
}: {
	href: string;
	onClick: () => void;
	children: ReactNode;
}) {
	const { t, lang } = useUiText();
	return (
		<a
			href={href}
			target="_blank"
			rel="noopener noreferrer"
			className="trader-link [overflow-wrap:anywhere]"
			onClick={onClick}
		>
			{children}
			<span lang={lang} className="sr-only">
				{" "}
				{t("optionsTraders.opensOnReddit")}
			</span>
		</a>
	);
}

/**
 * A Reddit post as a card, as an X post is: where and who, the title as written, Tradely's Chinese
 * summary on the Chinese page, its tags and the collector's numbers, then one link to the post,
 * described by its title. The post's own text is never shown.
 */
export function RedditPostCard({
	post,
	position,
	showSummary,
}: {
	post: RedditPost;
	position: number;
	showSummary: boolean;
}) {
	const { capture } = useAnalytics();
	const { t, lang } = useUiText();
	const formatDay = useFormatDay();
	const tags = postTags(post);
	const openPost = () =>
		capture("options_post_opened", {
			surface: SURFACE,
			placement: "feed",
			platform: "reddit",
			post_id: post.id,
			position,
			subreddit: post.subreddit,
		});
	return (
		<article className="trader-surface feed-card">
			<div className="flex min-w-0 items-start justify-between gap-3">
				<p className="min-w-0 font-mono text-muted-foreground text-xs leading-relaxed">
					<RedditLink
						href={subredditUrl(post.subreddit)}
						onClick={() =>
							capture("options_subreddit_opened", {
								surface: SURFACE,
								placement: "post",
								subreddit: post.subreddit,
							})
						}
					>
						r/{post.subreddit}
					</RedditLink>
					{" · "}
					<RedditLink
						href={userUrl(post.author)}
						onClick={() =>
							capture("options_profile_opened", {
								surface: SURFACE,
								placement: "post_author",
								platform: "reddit",
								handle: post.author,
							})
						}
					>
						u/{post.author}
					</RedditLink>
					{" · "}
					<time lang={lang} dateTime={post.postedAt}>
						{formatDay(post.postedAt)}
					</time>
				</p>
				{post.topic ? (
					<span lang={lang} className="feed-tag shrink-0">
						{t(TOPIC_LABELS[post.topic])}
					</span>
				) : null}
			</div>
			<h3
				id={`title-${post.id}`}
				dir="auto"
				className="font-semibold text-base leading-snug [overflow-wrap:anywhere]"
			>
				{post.title}
			</h3>
			{showSummary && post.summary ? (
				<p
					lang={summaryLang(post.summary)}
					className="text-muted-foreground text-sm leading-relaxed"
				>
					{post.summary}
				</p>
			) : null}
			{tags.length > 0 ? (
				<p className="flex flex-wrap gap-1.5">
					<span lang={lang} className="sr-only">
						{t("optionsTraders.filedUnder")}{" "}
					</span>
					{tags.map((tag) => (
						<span key={tag} className="feed-tag font-mono">
							{tag}
						</span>
					))}
				</p>
			) : null}
			<div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
				<p
					lang={lang}
					className="font-mono text-muted-foreground text-xs tabular-nums"
				>
					{t("optionsTraders.redditPostMetrics", {
						upvotes: count(post.score),
						comments: count(post.comments),
					})}
				</p>
				<a
					href={post.url}
					target="_blank"
					rel="noopener noreferrer"
					aria-describedby={`title-${post.id}`}
					className="trader-link inline-flex items-center gap-1 font-medium text-sm"
					onClick={openPost}
				>
					<PlatformIcon platform="reddit.com" size={12} />
					<span lang={lang}>{t("optionsTraders.openOnReddit")}</span>
					<ArrowUpRightIcon aria-hidden="true" size={14} />
				</a>
			</div>
		</article>
	);
}

/** The subreddits the list draws on, most posts first, each a link to the subreddit. */
export function SubredditPanel({
	subreddits,
}: {
	subreddits: readonly { name: string; count: number }[];
}) {
	const { capture } = useAnalytics();
	const { t, lang } = useUiText();
	return (
		<FeedPanel
			titleId="subreddits-title"
			title={t("optionsTraders.subredditsTitle")}
		>
			<ul>
				{subreddits.map(({ name, count }) => (
					<li
						key={name}
						className="feed-rail-item flex flex-wrap items-baseline gap-x-2 py-2.5 text-sm"
					>
						<RedditLink
							href={subredditUrl(name)}
							onClick={() =>
								capture("options_subreddit_opened", {
									surface: SURFACE,
									placement: "subreddit_list",
									subreddit: name,
								})
							}
						>
							<span className="font-mono font-semibold">r/{name}</span>
						</RedditLink>
						<span lang={lang} className="text-muted-foreground">
							{count === 1
								? t("optionsTraders.subredditPostsOne")
								: t("optionsTraders.subredditPosts", { count })}
						</span>
					</li>
				))}
			</ul>
		</FeedPanel>
	);
}
