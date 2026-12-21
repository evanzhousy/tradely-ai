import { cn } from "@tradely/ui/lib/utils";
import { ArrowUpRightIcon, XIcon } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Tweet } from "react-tweet/api";
import { useAnalytics } from "@/analytics/context";
import { getPostEmbed, getPostText } from "@/server/options-traders";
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
import { XEmbed } from "./x-embed";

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

/** Whole texts already loaded, by post id, so a card opened twice asks once. */
const fullTexts = new Map<string, Promise<string | null>>();
const loadFullText = (id: string) => {
	let text = fullTexts.get(id);
	if (!text) {
		text = getPostText({ data: { id } }).catch(() => {
			fullTexts.delete(id);
			return null;
		});
		fullTexts.set(id, text);
	}
	return text;
};
/** X's own data for posts already asked about, by post id; null when X has none. */
const embeds = new Map<string, Promise<Tweet | null>>();
const loadEmbed = (id: string) => {
	let embed = embeds.get(id);
	if (!embed) {
		embed = getPostEmbed({ data: { id } }).catch(() => {
			embeds.delete(id);
			return null;
		});
		embeds.set(id, embed);
	}
	return embed;
};
/** How long a mouse rests on a card before the whole post opens over it. */
const HOVER_MS = 350;
const useIsomorphicLayoutEffect =
	typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * A post as Tradely's own card: the author, the opening of the text as written, its tags and the
 * collector's numbers. The text is not a link: a screen reader would read the whole post as one name.
 * When the text is cut, resting the mouse on the card, or "Show full post" (for touch and keyboard),
 * opens the whole post over the card without moving the grid; Escape or a click outside closes it.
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
	const { t, lang } = useUiText();
	const card = useRef<HTMLElement>(null);
	const preview = useRef<HTMLParagraphElement>(null);
	const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
	const panel = useRef<HTMLDivElement>(null);
	const [clamped, setClamped] = useState(post.truncated);
	const [open, setOpen] = useState<"hover" | "pinned" | null>(null);
	const [full, setFull] = useState<string | null>(null);
	// Undefined until X answers; null when X has no embed, and the card's own text shows instead.
	const [embed, setEmbed] = useState<Tweet | null | undefined>(undefined);
	const [loading, setLoading] = useState(false);

	// A post shorter than the cut can still run past the card's six lines.
	useIsomorphicLayoutEffect(() => {
		const element = preview.current;
		if (!element || post.truncated) return;
		const measure = () =>
			setClamped(element.scrollHeight > element.clientHeight + 1);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		return () => observer.disconnect();
	}, [post.truncated, post.text]);

	useEffect(() => () => clearTimeout(timer.current), []);
	useEffect(() => {
		if (!open) return;
		const onKey = (event: KeyboardEvent) => {
			if (event.key === "Escape") setOpen(null);
		};
		const onDown = (event: PointerEvent) => {
			if (!card.current?.contains(event.target as Node)) setOpen(null);
		};
		window.addEventListener("keydown", onKey);
		window.addEventListener("pointerdown", onDown);
		return () => {
			window.removeEventListener("keydown", onKey);
			window.removeEventListener("pointerdown", onDown);
		};
	}, [open]);

	function show(mode: "hover" | "pinned") {
		setOpen(mode);
		if (embed === undefined) {
			setLoading(true);
			void loadEmbed(post.id).then((tweet) => {
				setEmbed(tweet);
				setLoading(false);
			});
		}
		// A tapped card may sit under the sticky header; bring the opened post's top into view.
		if (mode === "pinned")
			requestAnimationFrame(() =>
				panel.current?.scrollIntoView({ block: "nearest" }),
			);
		if (!post.truncated || full !== null) return;
		void loadFullText(post.id).then((text) => {
			if (text) setFull(text);
		});
	}

	return (
		<article
			ref={card}
			className={cn("relative", open && "z-30")}
			onPointerEnter={(event) => {
				if (event.pointerType !== "mouse" || open) return;
				timer.current = setTimeout(() => show("hover"), HOVER_MS);
			}}
			onPointerLeave={() => {
				clearTimeout(timer.current);
				setOpen((current) => (current === "hover" ? null : current));
			}}
		>
			<div className="trader-surface feed-card">
				<CardBody
					post={post}
					author={author}
					position={position}
					placement={placement}
					text={post.text}
					textRef={preview}
					clamp
				/>
				{clamped ? (
					<button
						type="button"
						lang={lang}
						aria-expanded={open !== null}
						onClick={() => (open ? setOpen(null) : show("pinned"))}
						className="trader-link -mt-1 self-start font-medium text-sm"
					>
						{t("optionsTraders.showFullPost")}
					</button>
				) : null}
			</div>
			{open ? (
				<div
					ref={panel}
					role="dialog"
					aria-label={t("optionsTraders.fullPost", { handle: author.handle })}
					aria-busy={loading}
					className={cn(
						"feed-card-full absolute inset-x-0 top-0 scroll-mt-24",
						embed ? "feed-card-embed" : "trader-surface feed-card",
						loading && "feed-card-loading",
					)}
				>
					{embed ? (
						<XEmbed
							tweet={embed}
							fullText={full ?? (post.truncated ? null : post.text)}
							language={post.language === "other" ? undefined : post.language}
						/>
					) : (
						<CardBody
							post={post}
							author={author}
							position={position}
							placement={placement}
							text={full ?? post.text}
							after={
								loading ? (
									<p lang={lang} className="text-muted-foreground text-sm">
										{t("optionsTraders.loadingFullPost")}
									</p>
								) : null
							}
						/>
					)}
					{/* X's embed has its own logo in that corner; Escape or a click outside closes it. */}
					{embed ? null : (
						<button
							type="button"
							lang={lang}
							onClick={() => setOpen(null)}
							aria-label={t("common.close")}
							className="absolute end-3 top-3 rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
						>
							<XIcon aria-hidden="true" size={16} />
						</button>
					)}
				</div>
			) : null}
		</article>
	);
}

/** The card's content: the full card shows it clamped, and the opened post in full. */
function CardBody({
	post,
	author,
	position,
	placement,
	text,
	textRef,
	clamp = false,
	after,
}: {
	post: FeedPost;
	author: PostAuthor;
	position: number;
	placement: "feed" | "traders_page";
	text: string;
	textRef?: React.Ref<HTMLParagraphElement>;
	clamp?: boolean;
	after?: React.ReactNode;
}) {
	const { capture } = useAnalytics();
	const { t, lang } = useUiText();
	const formatDay = useFormatDay();
	return (
		<>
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
				ref={textRef}
				lang={textLanguage(post.language)}
				dir="auto"
				className={cn(
					"whitespace-pre-line text-[0.9375rem] leading-relaxed [overflow-wrap:anywhere]",
					clamp && "line-clamp-6",
				)}
			>
				{text}
			</p>
			{after}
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
		</>
	);
}
