import { cn } from "@tradely/ui/lib/utils";
import { useEffect, useRef, useState } from "react";
import { AppLink } from "@/components/app-link";
import { listedSymbol, TradingViewTag } from "@/components/tradingview-tag";
import { useUiText } from "./ui-text";

/** The most of a card's tickers that get TradingView's tag; a post that lists dozens keeps the rest plain. */
const LIVE_TAGS = 4;

/** Whether an element is on screen, or within a short scroll of it. */
function useNearScreen<T extends HTMLElement>() {
	const ref = useRef<T>(null);
	const [near, setNear] = useState(false);
	useEffect(() => {
		const element = ref.current;
		if (!element) return;
		const observer = new IntersectionObserver(
			(entries) => setNear(entries.at(-1)?.isIntersecting ?? false),
			{ rootMargin: "200px 0px" },
		);
		observer.observe(element);
		return () => observer.disconnect();
	}, []);
	return [ref, near] as const;
}

function PlainTag({
	ticker,
	className,
}: {
	ticker: string;
	className?: string;
}) {
	return (
		<AppLink
			to="/tickers/$symbol"
			params={{ symbol: ticker }}
			className={cn("feed-tag feed-tag-link font-mono", className)}
		>
			{ticker}
		</AppLink>
	);
}

/**
 * The plain tag, with TradingView's in its place once it has drawn a quote. Once one tag on the page
 * has drawn, every slot keeps a pill's size, so later cards don't move. TradingView's tag can't be
 * reached by keyboard, so the plain link stays for it.
 */
function LiveTag({
	ticker,
	symbol,
	near,
}: {
	ticker: string;
	symbol: string;
	near: boolean;
}) {
	const [ready, setReady] = useState(false);
	return (
		<span className="ticker-slot">
			<PlainTag
				ticker={ticker}
				className={ready ? "sr-only focus-visible:not-sr-only" : undefined}
			/>
			{near ? (
				<span className={ready ? undefined : "ticker-slot-waiting"}>
					<TradingViewTag ticker={ticker} symbol={symbol} onReady={setReady} />
				</span>
			) : null}
		</span>
	);
}

/**
 * What a post is filed under: its tickers, then its other labels. The first tickers use TradingView's
 * tag while the card is on screen, so a feed of hundreds of posts runs only a screenful of them.
 */
export function TickerTags({
	tickers,
	labels,
	className,
}: {
	tickers: readonly string[];
	labels: readonly string[];
	className?: string;
}) {
	const { t, lang } = useUiText();
	const [ref, near] = useNearScreen<HTMLDivElement>();
	if (tickers.length === 0 && labels.length === 0) return null;
	return (
		<div
			ref={ref}
			// Resting the mouse here opens TradingView's chart, not the post (x-post-card.tsx).
			data-ticker-tags
			className={cn("flex flex-wrap items-center gap-1.5", className)}
		>
			<span lang={lang} className="sr-only">
				{t("optionsTraders.filedUnder")}{" "}
			</span>
			{tickers.map((ticker, index) => {
				const symbol = index < LIVE_TAGS ? listedSymbol(ticker) : null;
				return symbol ? (
					<LiveTag key={ticker} ticker={ticker} symbol={symbol} near={near} />
				) : (
					<PlainTag key={ticker} ticker={ticker} />
				);
			})}
			{labels.map((label) => (
				<span key={label} lang={lang} className="feed-tag">
					{label}
				</span>
			))}
		</div>
	);
}
