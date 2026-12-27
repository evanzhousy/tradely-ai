import { EyeIcon, ThumbsUpIcon } from "lucide-react";
import { type ReactNode, useCallback, useState } from "react";

import { useAnalytics } from "@/analytics/context";
import { FeedPanel, useFormatDay } from "./feed-ui";
import { formatMetric } from "./model";
import { PostFooter, PostHeader, PostStats } from "./post-card-parts";
import { TickerTags } from "./ticker-tags";
import { TOPIC_LABELS } from "./topic-tabs";
import { TraderAvatar } from "./trader-avatar";
import { useTranslated } from "./translated-text";
import { useUiText } from "./ui-text";
import type { ChannelCount, YouTubePost } from "./youtube-model";

const SURFACE = "options_traders_youtube";

/** Summaries are written in Chinese in Tradely Posts; one in another language gets no lang of its own. */
const summaryLang = (summary: string) =>
	/[㐀-鿿]/.test(summary) ? "zh-Hans" : undefined;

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
 * YouTube's thumbnail, from Tradely's own route, opening the video as the card's link does. That link
 * is the one keyboards and screen readers get, so this one is hidden from them. A video YouTube has
 * no picture for shows its card without one.
 */
function VideoThumbnail({
	post,
	onOpen,
}: {
	post: YouTubePost;
	onOpen: () => void;
}) {
	const [missing, setMissing] = useState(false);
	// A picture can fail before hydration, when no error handler is listening yet.
	const check = useCallback((image: HTMLImageElement | null) => {
		if (image?.complete && image.naturalWidth === 0) setMissing(true);
	}, []);
	if (missing) return null;
	return (
		<div aria-hidden="true" className="video-thumbnail">
			<a
				href={post.url}
				target="_blank"
				rel="noopener noreferrer"
				tabIndex={-1}
				onClick={onOpen}
			>
				<img
					ref={check}
					src={`/api/options-traders/thumbnail/youtube/${post.id}`}
					alt={post.title}
					width={640}
					height={360}
					loading="lazy"
					decoding="async"
					onError={() => setMissing(true)}
				/>
			</a>
		</div>
	);
}

/**
 * A YouTube video as a card, as a Reddit post is: the channel and day, YouTube's thumbnail, the title,
 * translated for a reader of another language, Tradely's Chinese summary on the Chinese page, its tags and the collector's numbers, then one link
 * to the video, described by its title. The video itself is never embedded or played here.
 */
export function YouTubeVideoCard({
	post,
	position,
	showSummary,
	placement = "feed",
	avatar = post.avatar ?? null,
}: {
	post: YouTubePost;
	position: number;
	showSummary: boolean;
	/** Where opening the post counts: this source's feed or the home page. */
	placement?: "feed" | "home";
	/** Tradely's own path for the channel's picture, where the page knows it. */
	avatar?: string | null;
}) {
	const { capture } = useAnalytics();
	const { t, lang } = useUiText();
	const formatDay = useFormatDay();
	const title = useTranslated(post);
	const openPost = () =>
		capture("options_post_opened", {
			surface: SURFACE,
			placement,
			platform: "youtube",
			post_id: post.id,
			position,
			handle: post.channelId,
		});
	return (
		<article className="trader-surface feed-card video-card">
			<PostHeader
				platform="youtube.com"
				author={{ name: post.channel, handle: post.channelId, avatar }}
				name={
					<p className="font-semibold leading-tight [overflow-wrap:anywhere]">
						<ChannelName
							name={post.channel}
							url={post.channelUrl}
							channelId={post.channelId}
							placement="post_author"
						/>
					</p>
				}
				meta={
					<time lang={lang} dateTime={post.postedAt}>
						{formatDay(post.postedAt)}
					</time>
				}
			/>
			<div className="video-card-body">
				<VideoThumbnail key={post.id} post={post} onOpen={openPost} />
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
						label={t("optionsTraders.youtubeVideoMetrics", {
							views: count(post.views),
							likes: count(post.likes),
						})}
						stats={[
							{ icon: EyeIcon, value: post.views },
							{ icon: ThumbsUpIcon, value: post.likes },
						]}
					/>
				}
			>
				<span lang={lang}>{t("optionsTraders.openOnYouTube")}</span>
			</PostFooter>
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
				{channels.map(({ id, name, url, avatar, count }) => (
					<li
						key={id}
						className="feed-rail-item flex items-center gap-2.5 py-2.5 text-sm"
					>
						<TraderAvatar
							profile={{ name, handle: id, avatar: avatar ?? null }}
							size={32}
						/>
						<span className="min-w-0 flex-1 font-semibold">
							<ChannelName
								name={name}
								url={url}
								channelId={id}
								placement="channel_list"
							/>
						</span>
						<span lang={lang} className="shrink-0 text-muted-foreground">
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
