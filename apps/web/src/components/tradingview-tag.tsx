import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/provider";

/**
 * Where each ticker is listed, as TradingView names it. Its web components need the exchange
 * (`NASDAQ:NVDA`) and draw nothing without the right one, so a ticker that isn't here keeps the
 * plain tag. Grouped by exchange to keep the list readable.
 */
const LISTINGS: Record<string, string> = {
	NASDAQ:
		"AAL AAOI AAPL ADBE ALAB AMAT AMD AMZN ANT APLD APP ARM ASML ASTS AVGO BKNG BZAI CEG COIN CORZ CRDO CRWD CRWV CSCO GOOG GOOGL HOOD IBIT IBKR INTC IREN KLAC LITE LRCX MARA META MRNA MRVL MSFT MSTR MU NBIS NDX NFLX NVDA PANW PLTR PYPL QQQ RIOT RKLB RUN SHOP SMCI SMH SNDK SOX SOXX SPCX STX TLN TLT TMUS TQQQ TSLA WDC WULF ZS",
	NYSE: "ANET BA BAC BB BE BMY BRK.B CAT CLS CRCL CRM CVS CVX DAL DELL GEV GME LLY MS NET NKE NOW OKLO ORCL RDDT S SHW TSM U UBER UNH VRT VST WMB",
	AMEX: "GDX GLD IWM KRE RSP SLV SOXL SPXL SPY UVXY XBI XLE XLK XLP XLU XLV",
	SP: "SPX",
	TVC: "DJI DXY RUT VIX",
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
 * TradingView's own ticker tag: logo, symbol and the day's move, with its chart on hover. It links to
 * Tradely's page for the ticker. `onReady` hears when it can be shown, so the caller keeps its plain
 * tag until then, and for good when TradingView can't be reached.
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
	const [language] = useState(locale === "zh" ? "zh_CN" : "en");
	const theme = resolvedTheme === "dark" ? "dark" : "light";

	useEffect(() => {
		const element = holder.current;
		if (!element) return;
		let live = true;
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
				element.replaceChildren(tag);
				report.current(true);
			})
			.catch(() => live && report.current(false));
		return () => {
			live = false;
			element.replaceChildren();
			report.current(false);
		};
	}, [ticker, symbol, theme, language]);

	return <span ref={holder} className="contents" />;
}
