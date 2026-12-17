import { ArrowUpRightIcon } from "lucide-react";

import { useAnalytics } from "@/analytics/context";
import { PlatformIcon } from "./brand-icons";
import {
	type FeedPost,
	type PostAuthor,
	postUrl,
	traderUrl,
} from "./feed-model";
import { KIND_TEXT, useFormatDay } from "./feed-ui";
import { formatMetric } from "./model";
import { TraderAvatar } from "./trader-avatar";
import { useUiText } from "./ui-text";

const textLanguage = (language: string) =>
	language === "other" ? undefined : language;

/** A count the collector didn't read shows as a dash, in either language. */
const count = (value: number | null) =>
	value === null ? "–" : formatMetric(value);

/**
 * The collector's numbers for a post, the only counts the page shows; the filter bar's one line
 * says when they were read.
 */
export function PostMetrics({ post }: { post: FeedPost }) {
	const { t, lang } = useUiText();
	return (
		<p
			lang={lang}
			className="font-mono text-muted-foreground text-xs tabular-nums"
		>
			{t("optionsTraders.postMetrics", {
				views: count(post.views),
				likes: count(post.likes),
				reposts: count(post.reposts),
			})}
		</p>
	);
}

/** A post's tickers and kind of trade, as our collection filed them. */
export function PostTags({ post }: { post: FeedPost }) {
	const { t, lang } = useUiText();
	if (post.tickers.length === 0 && !post.kind) return null;
	return (
		<p className="flex flex-wrap gap-1.5">
			<span lang={lang} className="sr-only">
				{t("optionsTraders.filedUnder")}{" "}
			</span>
			{post.tickers.map((ticker) => (
				<span key={ticker} className="feed-tag font-mono">
					{ticker}
				</span>
			))}
			{post.kind ? (
				<span lang={lang} className="feed-tag">
					{t(KIND_TEXT[post.kind].label)}
				</span>
			) : null}
		</p>
	);
}

/**
 * A post as Tradely's own card: the author, the opening of the text as written, its tags and the
 * collector's numbers. The text is not a link: a screen reader would read the whole post as one name.
 */
export function XPostCard({
	post,
	author,
	position,
	placement = "feed",
}: {
	post: FeedPost;
	author: PostAuthor;
	position: number;
	/** Where the card's Open on X counts: the feed, or an opened trader on the trader page. */
	placement?: "feed" | "traders_page";
}) {
	const { capture } = useAnalytics();
	const { t, lang } = useUiText();
	const formatDay = useFormatDay();
	return (
		<article className="trader-surface feed-card">
			<div className="flex min-w-0 items-center gap-3">
				<TraderAvatar profile={author} size={40} />
				<div className="min-w-0">
					<a
						href={traderUrl(author)}
						target="_blank"
						rel="noopener noreferrer"
						className="trader-link relative block font-semibold leading-tight [overflow-wrap:anywhere]"
						onClick={() =>
							capture("options_profile_opened", {
								surface: "options_traders",
								placement: "post_author",
								platform: "x",
								handle: author.handle,
							})
						}
					>
						{author.name}
						<span lang={lang} className="sr-only">
							{" "}
							{t("optionsTraders.opensXProfile")}
						</span>
					</a>
					<p className="mt-0.5 font-mono text-muted-foreground text-xs [overflow-wrap:anywhere]">
						@{author.handle} ·{" "}
						<time lang={lang} dateTime={post.postedAt}>
							{formatDay(post.postedAt)}
						</time>
					</p>
				</div>
			</div>
			<p
				lang={textLanguage(post.language)}
				dir="auto"
				className="line-clamp-6 whitespace-pre-line text-[0.9375rem] leading-relaxed [overflow-wrap:anywhere]"
			>
				{post.text}
			</p>
			<PostTags post={post} />
			<div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
				<PostMetrics post={post} />
				<a
					href={postUrl(post)}
					target="_blank"
					rel="noopener noreferrer"
					className="trader-link inline-flex items-center gap-1 font-medium text-sm"
					onClick={() =>
						capture("options_post_opened", {
							surface: "options_traders",
							placement,
							platform: "x",
							post_id: post.id,
							position,
							handle: author.handle,
						})
					}
				>
					<PlatformIcon platform="x.com" size={12} />
					<span lang={lang}>{t("optionsTraders.openOnX")}</span>
					<ArrowUpRightIcon aria-hidden="true" size={14} />
					<span lang={lang} className="sr-only">
						{" "}
						(
						{t("optionsTraders.postBy", {
							handle: author.handle,
							date: formatDay(post.postedAt),
						})}
						)
					</span>
				</a>
			</div>
		</article>
	);
}
