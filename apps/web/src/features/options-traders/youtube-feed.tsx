import { ArrowUpRightIcon } from "lucide-react";
import type { ReactNode } from "react";

import { useAnalytics } from "@/analytics/context";
import { PlatformIcon } from "./brand-icons";
import { FeedPanel, useFormatDay } from "./feed-ui";
import { formatMetric } from "./model";
import { TOPIC_LABELS } from "./topic-tabs";
import { useUiText } from "./ui-text";
import type { ChannelCount, YouTubePost } from "./youtube-model";

const SURFACE = "options_traders_youtube";

/** Summaries are written in Chinese in Tradely Posts; one in another language gets no lang of its own. */
const summaryLang = (summary: string) =>
	/[㐀-鿿]/.test(summary) ? "zh-Hans" : undefined;

/** "Other" is the database's placeholder, not a ticker or a structure a reader can look up. */
const postTags = (post: YouTubePost) => [
	...post.tickers.filter((ticker) => ticker !== "Other"),
	...(post.structure && post.structure !== "Other" ? [post.structure] : []),
];

const count = (value: number | null) =>
	value === null ? "–" : formatMetric(value);

function YouTubeLink({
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
				{t("optionsTraders.opensOnYouTube")}
			</span>
		</a>
	);
}

/** The channel's name, as a link to its page when the stored handle makes one. */
function ChannelName({
	name,
	url,
	channelId,
	placement,
}: {
	name: string;
	url: string | null;
	channelId: string;
	placement: "post_author" | "channel_list";
}) {
	const { capture } = useAnalytics();
	if (!url) return <span dir="auto">{name}</span>;
	return (
		<YouTubeLink
			href={url}
			onClick={() =>
				capture("options_profile_opened", {
					surface: SURFACE,
					placement,
					platform: "youtube",
					handle: channelId,
				})
			}
		>
			<span dir="auto">{name}</span>
		</YouTubeLink>
	);
}

/**
 * A YouTube video as a card, as a Reddit post is: the channel and day, the title as written,
 * Tradely's Chinese summary on the Chinese page, its tags and the collector's numbers, then one link
 * to the video, described by its title. Nothing from the video itself is embedded or played here.
 */
export function YouTubeVideoCard({
	post,
	position,
	showSummary,
}: {
	post: YouTubePost;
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
			platform: "youtube",
			post_id: post.id,
			position,
			handle: post.channelId,
		});
	return (
		<article className="trader-surface feed-card">
			<div className="flex min-w-0 items-start justify-between gap-3">
				<p className="min-w-0 font-mono text-muted-foreground text-xs leading-relaxed">
					<ChannelName
						name={post.channel}
						url={post.channelUrl}
						channelId={post.channelId}
						placement="post_author"
					/>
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
					{t("optionsTraders.youtubeVideoMetrics", {
						views: count(post.views),
						likes: count(post.likes),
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
					<PlatformIcon platform="youtube.com" size={12} />
					<span lang={lang}>{t("optionsTraders.openOnYouTube")}</span>
					<ArrowUpRightIcon aria-hidden="true" size={14} />
				</a>
			</div>
		</article>
	);
}

/** The channels the list draws on, most videos first, each a link to the channel when it has one. */
export function ChannelPanel({
	channels,
}: {
	channels: readonly ChannelCount[];
}) {
	const { t, lang } = useUiText();
	return (
		<FeedPanel
			titleId="channels-title"
			title={t("optionsTraders.channelsTitle")}
		>
			<ul>
				{channels.map(({ id, name, url, count }) => (
					<li
						key={id}
						className="feed-rail-item flex flex-wrap items-baseline gap-x-2 py-2.5 text-sm"
					>
						<span className="font-semibold">
							<ChannelName
								name={name}
								url={url}
								channelId={id}
								placement="channel_list"
							/>
						</span>
						<span lang={lang} className="text-muted-foreground">
							{count === 1
								? t("optionsTraders.channelVideosOne")
								: t("optionsTraders.channelVideos", { count })}
						</span>
					</li>
				))}
			</ul>
		</FeedPanel>
	);
}
