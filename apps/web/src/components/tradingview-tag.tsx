import { useNavigate } from "@tanstack/react-router";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/provider";

/**
 * Where each ticker is listed, as TradingView names it. Its web components need the exchange
 * (`NASDAQ:NVDA`) and draw nothing without the right one, so a ticker that isn't here keeps the
 * plain tag. So do the indexes (SPX, VIX, NDX and the like), which TradingView shows on its charts but
 * not in this tag. Grouped by exchange to keep the list readable.
 */
const LISTINGS: Record<string, string> = {
	NASDAQ:
		"AAL AAOI AAPL ADBE ALAB AMAT AMD AMZN ANT APLD APP ARM ASML ASTS AVGO BKNG BZAI CEG COIN CORZ CRDO CRWD CRWV CSCO GOOG GOOGL HOOD IBIT IBKR INTC IREN KLAC LITE LRCX MARA META MRNA MRVL MSFT MSTR MU NBIS NFLX NVDA PANW PLTR PYPL QQQ RIOT RKLB RUN SHOP SMCI SMH SNDK SOXX SPCX STX TLN TLT TMUS TQQQ TSLA WDC WULF ZS",
	NYSE: "ANET BA BAC BB BE BMY BRK.B CAT CLS CRCL CRM CVS CVX DAL DELL GEV GME LLY MS NET NKE NOW OKLO ORCL RDDT S SHW TSM U UBER UNH VRT VST WMB",
	AMEX: "GDX GLD IWM KRE RSP SLV SOXL SPXL SPY UVXY XBI XLE XLK XLP XLU XLV",
};
const EXCHANGE = new Map(
	Object.entries(LISTINGS).flatMap(([exchange, tickers]) =>
		tickers.split(" ").map((ticker) => [ticker, exchange] as const),
	),
);
const COINS: Record<string, string> = {
	BTC: "BITSTAMP:BTCUSD",
	ETH: "BITSTAMP:ETHUSD",
};

/** A ticker with its exchange, or null when TradingView's tag can't be asked for it. */
export function listedSymbol(ticker: string): string | null {
	const exchange = EXCHANGE.get(ticker);
	return exchange ? `${exchange}:${ticker}` : (COINS[ticker] ?? null);
}

/** TradingView's script, once per page: it registers <tv-ticker-tag>. A failed load can be retried. */
let script: Promise<unknown> | undefined;
function loadTag(language: string) {
	script ??= import(
		/* @vite-ignore */ `https://widgets.tradingview-widget.com/w/${language}/tv-ticker-tag.js`
	).catch((error) => {
		script = undefined;
		throw error;
	});
	return script;
}

/**
 * The width of a tag still waiting for its quote, the same for every ticker, read off the page's first
 * one. TradingView's tag keeps its insides closed and announces nothing, so its size is the only sign
 * that it has drawn: another width at a pill's height. An error leaves one line of bare text, which is
 * shorter.
 */
let waitingWidth: number | undefined;
const PILL_HEIGHT = 30;
function hasDrawn(tag: HTMLElement): boolean {
	const { width, height } = tag.getBoundingClientRect();
	if (height < PILL_HEIGHT) return false;
	waitingWidth ??= width;
	return Math.abs(width - waitingWidth) > 2;
}

/**
 * TradingView's own ticker tag: logo, symbol and the day's move, with its chart on hover. A
 * click, and its chart's own link, go to Tradely's page for the ticker. `onReady` hears when it has
 * drawn a quote, so the caller keeps its plain tag until then, and for good when TradingView can't be
 * reached.
 */
export function TradingViewTag({
	ticker,
	symbol,
	onReady,
}: {
	ticker: string;
	symbol: string;
	onReady: (ready: boolean) => void;
}) {
	const holder = useRef<HTMLSpanElement>(null);
	const report = useRef(onReady);
	report.current = onReady;
	const { resolvedTheme } = useTheme();
	const { locale } = useI18n();
	const navigate = useNavigate();
	const [language] = useState(locale === "zh" ? "zh_CN" : "en");
	const theme = resolvedTheme === "dark" ? "dark" : "light";

	useEffect(() => {
		const element = holder.current;
		if (!element) return;
		let live = true;
		let observer: ResizeObserver | undefined;
		loadTag(language)
			.then(() => {
				if (!live) return;
				const tag = document.createElement("tv-ticker-tag");
				tag.setAttribute("symbol", symbol);
				tag.setAttribute("theme", theme);
				tag.setAttribute(
					"symbol-url",
					`${window.location.origin}/tickers/${encodeURIComponent(ticker)}`,
				);
				tag.addEventListener("click", (event) => {
					// Its chart is part of the tag; only a click on the pill itself is ours.
					const box = tag.getBoundingClientRect();
					if (
						event.clientX < box.left ||
						event.clientX > box.right ||
						event.clientY < box.top ||
						event.clientY > box.bottom
					)
						return;
					void navigate({ to: "/tickers/$symbol", params: { symbol: ticker } });
				});
				element.replaceChildren(tag);
				observer = new ResizeObserver(() => {
					const drawn = hasDrawn(tag);
					// Quotes reach this reader, so every slot now holds room for one (pages.css).
					if (drawn) document.documentElement.dataset.liveTags = "";
					report.current(drawn);
				});
				observer.observe(tag);
			})
			.catch(() => live && report.current(false));
		return () => {
			live = false;
			observer?.disconnect();
			element.replaceChildren();
			report.current(false);
		};
	}, [ticker, symbol, theme, language, navigate]);

	return <span ref={holder} className="contents" />;
}
