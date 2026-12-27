import { useNavigate } from "@tanstack/react-router";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/provider";
import { loadTradingView } from "./tradingview-script";

/**
 * Where each ticker is listed, as TradingView names it (`NASDAQ:NVDA`). A bare name can land on a
 * foreign company with the same letters (SPX draws a German listing of SpaceX), so the tag is only ever
 * asked for a US listing. A ticker that isn't here is tried on each US exchange in turn.
 */
const LISTINGS: Record<string, string> = {
	NASDAQ:
		"AAL AAOI AAPL ADBE ALAB AMAT AMD AMZN ANT ANTD APLD APP ARM ASML ASTS AVGO BKNG BTDR BZAI CEG CIBR CIFR COIN CORZ COST CRDO CRML CRWD CRWV CSCO DOCU EOSE FIVE FTNT GFS GOOG GOOGL HOOD HUT IBIT IBKR INTC IREN KEEL KLAC LITE LRCX LSCC MARA META MRNA MRVL MSFT MSTR MU MULL NBIS NFLX NTSK NVDA ONDS PANW PAYX PLTR PYPL QCOM QQQ QQQI RIOT RIVN RKLB ROST RUN SFM SHOP SKHY SMCI SMH SNDK SOXX SPCX STX TLN TLT TMUS TQQQ TSLA TSLL USAR WDC WMT WULF XRX ZS",
	NYSE: "AMC ANET BA BABA BAC BB BBW BE BLK BMY BRK.B BSX CAT CAVA CLS COHR CRCL CRL CRM CVS CVX DAL DELL DIS DVN EQT FPS GEV GME HD HIMS KO LEN LLY LMT LOW MCD MP MS NEM NET NKE NOW OKLO ORCL OXY PG PM RBLX RDDT RDW S SE SHW SLB STWD TE TGT TJX TMO TSM U UBER UNH VCX VRT VST WHR WMB ZETA",
	AMEX: "CHPY DIA GDX GLD HYG IWM KBE KRE LQD RSP RSPD RSPS SLV SOXL SPXL SPY UPRO USO UUUU VOO VT VTI VUG XBI XLE XLF XLK XLP XLU XLV XLY XOP ZSL",
	CBOE: "ANSS IGV SVIX SVXY UVXY VXX",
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

/**
 * Indexes and futures as traders write them. TradingView keeps the real ones out of its tag, and some
 * share their letters with a company (ES is Eversource), so they stay plain.
 */
const PLAIN_ONLY = new Set(
	"SPX SPXW XSP NDX NDXP RUT DJI DJX VIX VVIX VXN SOX DXY ES MES NQ MNQ RTY M2K YM MYM GC MGC SI CL MCL NG ZN ZB".split(
		" ",
	),
);
const US_EXCHANGES = ["NASDAQ", "NYSE", "AMEX", "CBOE"];

/** A ticker with its exchange, or null when it isn't in the list above. */
export function listedSymbol(ticker: string): string | null {
	const exchange = EXCHANGE.get(ticker);
	return exchange ? `${exchange}:${ticker}` : (COINS[ticker] ?? null);
}

/** The names to ask TradingView's tag for, in order. Empty when the ticker stays plain. */
function symbolsToTry(ticker: string): string[] {
	const listed = listedSymbol(ticker);
	if (listed) return [listed];
	if (PLAIN_ONLY.has(ticker)) return [];
	return US_EXCHANGES.map((exchange) => `${exchange}:${ticker}`);
}

/** Whether TradingView's tag can be asked for a ticker at all. */
export const canTag = (ticker: string) => symbolsToTry(ticker).length > 0;

/**
 * TradingView's own ticker tag: logo, symbol and the day's move, with its chart on hover. A
 * click, and its chart's own link, go to Tradely's page for the ticker. `onReady` hears when it has
 * drawn a quote, so the caller keeps its plain tag until then, and for good when TradingView can't be
 * reached.
 */
export function TradingViewTag({
	ticker,
	onReady,
}: {
	ticker: string;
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
		const symbols = symbolsToTry(ticker);
		const draw = (attempt: number) => {
			const symbol = symbols[attempt];
			if (!live || !symbol) return;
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
			// A name it doesn't know gives an error and then "ready", with bare text for a tag.
			let failed = false;
			tag.addEventListener("tv-widget-error", () => {
				if (failed || !live) return;
				failed = true;
				report.current(false);
				draw(attempt + 1);
			});
			tag.addEventListener("tv-widget-ready", () => {
				if (failed || !live) return;
				// Quotes reach this reader, so every slot now holds room for one (pages.css).
				document.documentElement.dataset.liveTags = "";
				report.current(true);
			});
			element.replaceChildren(tag);
		};
		loadTradingView("tv-ticker-tag", language)
			.then(() => draw(0))
			.catch(() => live && report.current(false));
		return () => {
			live = false;
			element.replaceChildren();
			report.current(false);
		};
	}, [ticker, theme, language, navigate]);

	return <span ref={holder} className="contents" />;
}
