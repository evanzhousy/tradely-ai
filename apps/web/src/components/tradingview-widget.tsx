import { useTheme } from "next-themes";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/provider";

/** TradingView's embed scripts, by widget. */
const SCRIPTS = {
	"symbol-info":
		"https://s3.tradingview.com/external-embedding/embed-widget-symbol-info.js",
	"advanced-chart":
		"https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js",
	"ticker-tape":
		"https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js",
} as const;

/**
 * Index and volatility tickers as traders write them, in the names TradingView lists them under.
 * A stock or fund ticker needs no exchange: TradingView finds its main listing.
 */
const TRADINGVIEW_NAMES: Record<string, string> = {
	SPX: "SP:SPX",
	NDX: "NASDAQ:NDX",
	RUT: "TVC:RUT",
	DJI: "TVC:DJI",
	VIX: "TVC:VIX",
	DXY: "TVC:DXY",
	BTC: "BITSTAMP:BTCUSD",
	ETH: "BITSTAMP:ETHUSD",
};

export const tradingViewSymbol = (ticker: string) =>
	TRADINGVIEW_NAMES[ticker] ?? ticker.replace(".", "_");

/** TradingView's own page for a ticker, where its quote and chart always work. */
export const tradingViewUrl = (ticker: string) =>
	`https://www.tradingview.com/chart/?symbol=${encodeURIComponent(tradingViewSymbol(ticker))}`;

/** How long a widget has to say it loaded before the fallback shows. */
const LOAD_MS = 10_000;

/**
 * One of TradingView's free widgets, drawn by TradingView's own script in its own frame. The
 * config's theme and language follow the site's; the widget is drawn again when either changes.
 * When the script or its frame doesn't load (a blocker, a browser that refuses outside frames, a
 * network that keeps TradingView out), `fallback` shows in its place.
 */
export function TradingViewWidget({
	widget,
	config,
	label,
	className,
	fallback = null,
	onFailedChange,
}: {
	widget: keyof typeof SCRIPTS;
	config: Record<string, unknown>;
	/** What the widget shows, for screen readers. */
	label: string;
	className?: string;
	fallback?: ReactNode;
	/** Hears whether the widget failed, so a page can word one notice for several widgets. */
	onFailedChange?: (failed: boolean) => void;
}) {
	const holder = useRef<HTMLDivElement>(null);
	const [failed, setFailed] = useState(false);
	const report = useRef(onFailedChange);
	report.current = onFailedChange;
	useEffect(() => report.current?.(failed), [failed]);
	const { resolvedTheme } = useTheme();
	const { locale } = useI18n();
	const theme = resolvedTheme === "dark" ? "dark" : "light";
	const settings = JSON.stringify({
		...config,
		locale: locale === "zh" ? "zh_CN" : "en",
		colorTheme: theme,
		theme,
		isTransparent: true,
	});

	useEffect(() => {
		const element = holder.current;
		if (!element) return;
		setFailed(false);
		// TradingView's script takes over the box it sits in, so it gets a box of its own.
		const box = document.createElement("div");
		box.className = "tradingview-widget-container";
		box.style.height = "100%";
		const inner = document.createElement("div");
		inner.className = "tradingview-widget-container__widget";
		inner.style.height = "100%";
		const script = document.createElement("script");
		script.src = SCRIPTS[widget];
		script.async = true;
		script.type = "text/javascript";
		// TradingView's scripts read their settings from their own text.
		script.textContent = settings;

		const fail = () => setFailed(true);
		const timer = setTimeout(fail, LOAD_MS);
		// Any word from the widget's own frame means TradingView drew it.
		const onMessage = (event: MessageEvent) => {
			const frame = box.querySelector("iframe");
			if (frame && event.source === frame.contentWindow) clearTimeout(timer);
		};
		script.addEventListener("error", () => {
			clearTimeout(timer);
			fail();
		});
		window.addEventListener("message", onMessage);
		box.append(inner, script);
		element.replaceChildren(box);
		return () => {
			clearTimeout(timer);
			window.removeEventListener("message", onMessage);
			element.replaceChildren();
		};
	}, [widget, settings]);

	return (
		<>
			<section
				aria-label={label}
				className={className}
				hidden={failed}
				ref={holder}
			/>
			{failed ? fallback : null}
		</>
	);
}
