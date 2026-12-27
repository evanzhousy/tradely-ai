import { cn } from "@tradely/ui/lib/utils";
import { EyeIcon, HeartIcon, Repeat2Icon, XIcon } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useAnalytics } from "@/analytics/context";
import { getPostText, getPostTranslation } from "@/server/options-traders";
import {
	type FeedPost,
	type PostAuthor,
	postUrl,
	traderUrl,
} from "./feed-model";
import { KIND_TEXT, useFormatDay } from "./feed-ui";
import { formatMetric } from "./model";
import {
	PostFooter,
	PostHeader,
	PostPicture,
	PostStats,
	picturePath,
} from "./post-card-parts";
import { TickerTags } from "./ticker-tags";
import { useTranslated } from "./translated-text";
import type { Translation } from "./translation";
import { useUiText } from "./ui-text";
import { XEmbed } from "./x-embed";

/** A count the collector didn't read is a dash, in either language. */
const count = (value: number | null) =>
	value === null ? "–" : formatMetric(value);

/** Whole texts already loaded, by post id and language, so a card opened twice asks once. */
const fullTexts = new Map<string, Promise<string | null>>();
/** The whole post as written, or its whole translation. */
const loadFullText = (id: string, translation: Translation | null) => {
	const key = `${id}:${translation?.locale ?? "original"}`;
	let text = fullTexts.get(key);
	if (!text) {
		text = (
			translation
				? getPostTranslation({ data: { id, locale: translation.locale } })
				: getPostText({ data: { id } })
		).catch(() => {
			fullTexts.delete(key);
			return null;
		});
		fullTexts.set(key, text);
	}
	return text;
};
/** How long a mouse rests on a card before X's embed opens over it. */
const HOVER_MS = 350;
/** How long the mouse can be off a hover-opened post before it closes. */
const LEAVE_MS = 200;
const useIsomorphicLayoutEffect =
	typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * A post as Tradely's own card: the author, the opening of the text as written, its tags and the
 * collector's numbers. The text is not a link: a screen reader would read the whole post as one name.
 * Resting the mouse on the card opens X's own embed in its place, and nothing of ours shows with it;
 * the card stays as it is until X has drawn the post, and when X can't. "Show full post" (for touch
 * and keyboard) opens the same embed, or the whole text when X can't draw it. Neither moves the grid;
 * Escape or a click outside closes it.
 *
 * A post in another language shows its translation first, with "Show original". X's embed is always the
 * original, so the mouse resting on the translation leaves it readable, and "Show full post" opens the
 * whole translation.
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
	/** Where the card's Open on X counts: the feed, an opened trader on the trader page, or the home page. */
	placement?: "feed" | "traders_page" | "home";
}) {
	const { t, lang } = useUiText();
	const card = useRef<HTMLElement>(null);
	const preview = useRef<HTMLParagraphElement>(null);
	const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
	const panel = useRef<HTMLDivElement>(null);
	const { shown, lang: textLang, note } = useTranslated(post);
	const text = shown?.text ?? post.text;
	const truncated = shown?.truncated ?? post.truncated;
	const [clamped, setClamped] = useState(truncated);
	const [open, setOpen] = useState<"hover" | "pinned" | null>(null);
	/** The whole text, and whether it is the translation, so one never stands in for the other. */
	const [full, setFull] = useState<{
		text: string;
		locale: string | null;
	} | null>(null);
	const locale = shown?.locale ?? null;
	const fullText = full?.locale === locale ? full.text : null;
	// X's embed: being drawn, drawn, or not available (the card's own text shows then).
	const [embed, setEmbed] = useState<"loading" | "drawn" | "none">("loading");

	// A post shorter than the cut can still run past the card's six lines.
	useIsomorphicLayoutEffect(() => {
		const element = preview.current;
		if (truncated) setClamped(true);
		if (!element || truncated) return;
		const measure = () =>
			setClamped(element.scrollHeight > element.clientHeight + 1);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		return () => observer.disconnect();
	}, [truncated, text]);

	useEffect(() => () => clearTimeout(timer.current), []);
	// The opened post and the card under it say the same thing, so a change of text closes it.
	// biome-ignore lint/correctness/useExhaustiveDependencies: only a change of text closes it.
	useEffect(() => setOpen(null), [locale]);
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
		// A click right after the mouse arrives must not be turned back into a hover by its timer.
		clearTimeout(timer.current);
		// Each try asks X again: its script answers a failed connection as it does a deleted post.
		if (shown) setEmbed(mode === "pinned" ? "none" : "loading");
		else if (!open || embed === "none") setEmbed("loading");
		setOpen(mode);
		// A tapped card may sit under the sticky header; bring the opened post's top into view.
		if (mode === "pinned")
			requestAnimationFrame(() =>
				panel.current?.scrollIntoView({ block: "nearest" }),
			);
		if (!truncated || fullText !== null) return;
		void loadFullText(post.id, shown).then((whole) => {
			if (whole) setFull({ text: whole, locale });
		});
	}

	return (
		<article
			ref={card}
			className={cn("relative", open && "z-30")}
			onPointerEnter={(event) => {
				if (event.pointerType !== "mouse") return;
				clearTimeout(timer.current);
			}}
			onPointerMove={(event) => {
				if (event.pointerType !== "mouse" || open) return;
				clearTimeout(timer.current);
				// TradingView's tags open their own chart, so the post stays out of its way.
				// So does the embed of a translation being read, or it would cover it with the original.
				if (
					(event.target as Element).closest(
						"[data-ticker-tags], [data-translation]",
					)
				)
					return;
				timer.current = setTimeout(() => show("hover"), HOVER_MS);
			}}
			onPointerLeave={() => {
				clearTimeout(timer.current);
				// A short grace, so passing over the edge of X's frame doesn't snap the post shut.
				timer.current = setTimeout(
					() => setOpen((current) => (current === "hover" ? null : current)),
					LEAVE_MS,
				);
			}}
		>
			<div
				className={cn(
					"trader-surface feed-card",
					// X's embed can be shorter than the card, which must not show around it.
					open && embed === "drawn" && "pointer-events-none opacity-0",
				)}
			>
				<CardBody
					post={post}
					author={author}
					position={position}
					placement={placement}
					text={text}
					textLang={textLang}
					translated={shown !== null}
					note={note}
					textRef={preview}
					busy={open !== null && embed === "loading"}
					clamp
					after={
						clamped ? (
							<button
								type="button"
								lang={lang}
								aria-expanded={open !== null}
								onClick={() =>
									open === "pinned" ? setOpen(null) : show("pinned")
								}
								className="trader-link -mt-1 self-start font-medium text-sm"
							>
								{open === "pinned" && embed === "loading"
									? t("optionsTraders.loadingFullPost")
									: t("optionsTraders.showFullPost")}
							</button>
						) : null
					}
				/>
			</div>
			{open && (embed !== "none" || open === "pinned") ? (
				<div
					ref={panel}
					role="dialog"
					aria-label={t("optionsTraders.fullPost", { handle: author.handle })}
					aria-busy={embed === "loading"}
					className={cn(
						"absolute inset-x-0 top-0 scroll-mt-24",
						embed === "none"
							? "feed-card-full trader-surface feed-card"
							: // X draws into this box out of sight, and it shows once X is done.
								embed === "drawn"
								? "feed-card-full feed-card-embed"
								: "x-embed-pending",
					)}
				>
					{embed === "none" ? (
						<>
							<CardBody
								post={post}
								author={author}
								position={position}
								placement={placement}
								text={fullText ?? text}
								textLang={textLang}
								translated={shown !== null}
								note={note}
							/>
							<button
								type="button"
								lang={lang}
								onClick={() => setOpen(null)}
								aria-label={t("common.close")}
								className="absolute end-12 top-4 rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
							>
								<XIcon aria-hidden="true" size={16} />
							</button>
						</>
					) : (
						<XEmbed
							id={post.id}
							onResult={(result) => {
								// The card is still up under a resting mouse, so a slow post can take its time;
								// a reader who asked for the whole post gets our text instead.
								if (result === "slow" && open === "hover") return;
								setEmbed(result === "drawn" ? "drawn" : "none");
							}}
						/>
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
	textLang,
	translated,
	note,
	textRef,
	clamp = false,
	busy = false,
	after,
}: {
	post: FeedPost;
	author: PostAuthor;
	position: number;
	placement: "feed" | "traders_page" | "home";
	text: string;
	textLang: string | undefined;
	/** Whether the text is a translation, which X's embed must not cover. */
	translated: boolean;
	/** Under a translated post: what it was translated from, and the way to the original. */
	note: React.ReactNode;
	textRef?: React.Ref<HTMLParagraphElement>;
	clamp?: boolean;
	busy?: boolean;
	/** Shown under the text: the button that opens all of it. */
	after?: React.ReactNode;
}) {
	const { capture } = useAnalytics();
	const { t, lang } = useUiText();
	const formatDay = useFormatDay();
	const openPost = () =>
		capture("options_post_opened", {
			surface: "options_traders",
			placement,
			platform: "x",
			post_id: post.id,
			position,
			handle: author.handle,
		});
	return (
		<>
			<PostHeader
				platform="x.com"
				author={author}
				busy={busy}
				name={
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
				}
				meta={
					<>
						@{author.handle} ·{" "}
						<time lang={lang} dateTime={post.postedAt}>
							{formatDay(post.postedAt)}
						</time>
					</>
				}
			/>
			<div
				className="flex flex-col gap-3"
				data-translation={translated || undefined}
			>
				{note}
				<p
					ref={textRef}
					lang={textLang}
					dir="auto"
					className={cn(
						"whitespace-pre-line text-[0.9375rem] leading-relaxed [overflow-wrap:anywhere]",
						clamp && "line-clamp-6",
					)}
				>
					{text}
				</p>
				{after}
			</div>
			{post.picture ? (
				<PostPicture
					src={picturePath("x", post.id)}
					href={postUrl(post)}
					title={post.text}
					size={post.picture}
					onOpen={openPost}
				/>
			) : null}
			<TickerTags
				tickers={post.tickers}
				labels={post.kind ? [t(KIND_TEXT[post.kind].label)] : []}
			/>
			<PostFooter
				href={postUrl(post)}
				onOpen={openPost}
				stats={
					<PostStats
						label={t("optionsTraders.postMetrics", {
							views: count(post.views),
							likes: count(post.likes),
							reposts: count(post.reposts),
						})}
						stats={[
							{ icon: EyeIcon, value: post.views },
							{ icon: HeartIcon, value: post.likes },
							{ icon: Repeat2Icon, value: post.reposts },
						]}
					/>
				}
			>
				<span lang={lang}>{t("optionsTraders.openOnX")}</span>
				<span lang={lang} className="sr-only">
					{" "}
					(
					{t("optionsTraders.postBy", {
						handle: author.handle,
						date: formatDay(post.postedAt),
					})}
					)
				</span>
			</PostFooter>
		</>
	);
}
