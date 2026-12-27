import { ArrowBigUpIcon, MessageSquareIcon } from "lucide-react";
import type { ReactNode } from "react";

import { useAnalytics } from "@/analytics/context";
import { FeedPanel, useFormatDay } from "./feed-ui";
import { formatMetric } from "./model";
import {
	PostFooter,
	PostHeader,
	PostPicture,
	PostStats,
	picturePath,
} from "./post-card-parts";
import type { RedditPost } from "./reddit-model";
import { TickerTags } from "./ticker-tags";
import { TOPIC_LABELS } from "./topic-tabs";
import { useTranslated } from "./translated-text";
import { useUiText } from "./ui-text";

const SURFACE = "options_traders_reddit";

export const subredditUrl = (name: string) =>
	`https://www.reddit.com/r/${name}/`;
const userUrl = (name: string) => `https://www.reddit.com/user/${name}/`;

/** Summaries are written in Chinese in Tradely Posts; one in another language gets no lang of its own. */
const summaryLang = (summary: string) =>
	/[㐀-鿿]/.test(summary) ? "zh-Hans" : undefined;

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
 * A Reddit post as a card, as an X post is: where and who, the title, translated for a reader of another language, Tradely's Chinese
 * summary on the Chinese page, its tags and the collector's numbers, then one link to the post,
 * described by its title. The post's own text is never shown.
 */
export function RedditPostCard({
	post,
	position,
	showSummary,
	placement = "feed",
}: {
	post: RedditPost;
	position: number;
	showSummary: boolean;
	/** Where opening the post counts: this source's feed or the home page. */
	placement?: "feed" | "home";
}) {
	const { capture } = useAnalytics();
	const { t, lang } = useUiText();
	const formatDay = useFormatDay();
	const title = useTranslated(post);
	const openPost = () =>
		capture("options_post_opened", {
			surface: SURFACE,
			placement,
			platform: "reddit",
			post_id: post.id,
			position,
			subreddit: post.subreddit,
		});
	return (
		<article className="trader-surface feed-card picture-card">
			<PostHeader
				platform="reddit.com"
				author={{ name: post.author, handle: post.author, avatar: null }}
				name={
					<p className="font-semibold leading-tight">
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
					</p>
				}
				meta={
					<>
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
						<time lang={lang} dateTime={post.postedAt}>
							{formatDay(post.postedAt)}
						</time>
					</>
				}
			/>
			<div className="picture-card-body">
				{post.picture ? (
					<PostPicture
						src={picturePath("reddit", post.id)}
						href={post.url}
						title={post.title}
						size={post.picture}
						onOpen={openPost}
					/>
				) : null}
				<div className="flex min-w-0 flex-col gap-3">
					<h3
						id={`title-${post.id}`}
						lang={title.lang}
						dir="auto"
						className="font-semibold text-base leading-snug [overflow-wrap:anywhere]"
					>
						{title.shown?.text ?? post.title}
					</h3>
					{title.note}
					{showSummary && post.summary ? (
						<p
							lang={summaryLang(post.summary)}
							className="text-muted-foreground text-sm leading-relaxed"
						>
							{post.summary}
						</p>
					) : null}
					<TickerTags
						tickers={post.tickers.filter((ticker) => ticker !== "Other")}
						labels={[
							...(post.topic ? [t(TOPIC_LABELS[post.topic])] : []),
							...(post.structure && post.structure !== "Other"
								? [post.structure]
								: []),
						]}
					/>
				</div>
			</div>
			<PostFooter
				href={post.url}
				onOpen={openPost}
				describedBy={`title-${post.id}`}
				stats={
					<PostStats
						label={t("optionsTraders.redditPostMetrics", {
							upvotes: count(post.score),
							comments: count(post.comments),
						})}
						stats={[
							{ icon: ArrowBigUpIcon, value: post.score },
							{ icon: MessageSquareIcon, value: post.comments },
						]}
					/>
				}
			>
				<span lang={lang}>{t("optionsTraders.openOnReddit")}</span>
			</PostFooter>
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
