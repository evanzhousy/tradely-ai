import { cn } from "@tradely/ui/lib/utils";
import { ArrowUpRightIcon, type LucideIcon } from "lucide-react";
import { type ReactNode, useCallback, useState } from "react";
import { SourceLogo } from "./brand-icons";
import {
	formatMetric,
	type PostPicture as PictureSize,
	type TraderPlatform,
} from "./model";
import { TraderAvatar } from "./trader-avatar";
import { useUiText } from "./ui-text";

/** The parts every post card shares, so an X post, a Reddit post and a YouTube video read alike. */

/** Who posted it and when, with the source's own logo in the corner. */
export function PostHeader({
	platform,
	author,
	name,
	meta,
	busy = false,
}: {
	platform: TraderPlatform;
	author: { name: string; handle: string; avatar: string | null };
	name: ReactNode;
	meta: ReactNode;
	/** The logo pulses while the source draws its own card. */
	busy?: boolean;
}) {
	return (
		<div className="flex min-w-0 items-start gap-3">
			<TraderAvatar profile={author} size={40} />
			<div className="min-w-0 flex-1">
				{name}
				<p className="mt-0.5 text-muted-foreground text-xs [overflow-wrap:anywhere]">
					{meta}
				</p>
			</div>
			<SourceLogo
				platform={platform}
				className={cn(busy && "motion-safe:animate-pulse")}
			/>
		</div>
	);
}

/** The tallest shape a picture gets, width over height; a longer one shows its top. */
const TALLEST = 1;

/**
 * The source's own picture for a post, from Tradely's route, opening the post as the card's link
 * does. That link is the one keyboards and screen readers get, so this one is hidden from them. A
 * picture that can't be loaded leaves the card as it is without one.
 */
export function PostPicture({
	src,
	href,
	title,
	size,
	onOpen,
}: {
	src: string;
	href: string;
	title: string;
	size: PictureSize;
	onOpen: () => void;
}) {
	const [missing, setMissing] = useState(false);
	// A picture can fail before hydration, when no error handler is listening yet.
	const check = useCallback((image: HTMLImageElement | null) => {
		if (image?.complete && image.naturalWidth === 0) setMissing(true);
	}, []);
	if (missing) return null;
	return (
		<div
			aria-hidden="true"
			className="post-picture"
			style={{ aspectRatio: Math.max(size.width / size.height, TALLEST) }}
		>
			<a
				href={href}
				target="_blank"
				rel="noopener noreferrer"
				tabIndex={-1}
				onClick={onOpen}
			>
				<img
					ref={check}
					src={src}
					alt={title}
					width={size.width}
					height={size.height}
					loading="lazy"
					decoding="async"
					onError={() => setMissing(true)}
				/>
			</a>
		</div>
	);
}

/** The path of a post's picture; the route finds the source's link by the post's id. */
export const picturePath = (source: "x" | "reddit", id: string) =>
	`/api/options-traders/picture/${source}:${id}`;

/** The collector's counts as icons; a screen reader hears `label`. A count it didn't read is a dash. */
export function PostStats({
	label,
	stats,
}: {
	label: string;
	stats: readonly { icon: LucideIcon; value: number | null }[];
}) {
	const { lang } = useUiText();
	return (
		<p className="flex items-center gap-3.5 text-muted-foreground text-xs tabular-nums">
			<span lang={lang} className="sr-only">
				{label}
			</span>
			{stats.map(({ icon: Icon, value }, index) => (
				<span
					key={index}
					aria-hidden="true"
					className="inline-flex items-center gap-1"
				>
					<Icon size={14} />
					{value === null ? "–" : formatMetric(value)}
				</span>
			))}
		</p>
	);
}

/** The card's last line: its counts, then the one link to the post. */
export function PostFooter({
	stats,
	href,
	onOpen,
	describedBy,
	children,
}: {
	stats: ReactNode;
	href: string;
	onOpen: () => void;
	describedBy?: string;
	/** The link's words. */
	children: ReactNode;
}) {
	return (
		<div className="feed-card-foot">
			{stats}
			<a
				href={href}
				target="_blank"
				rel="noopener noreferrer"
				aria-describedby={describedBy}
				className="trader-link inline-flex items-center gap-1 font-medium text-sm"
				onClick={onOpen}
			>
				{children}
				<ArrowUpRightIcon aria-hidden="true" size={14} />
			</a>
		</div>
	);
}
