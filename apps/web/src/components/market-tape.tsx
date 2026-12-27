import { useLocation, useNavigate } from "@tanstack/react-router";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";

import { useI18n } from "@/i18n/provider";
import { loadTickerIndex } from "@/lib/ticker-index";
import { loadTradingView } from "./tradingview-script";
import { listedSymbol } from "./tradingview-tag";

/**
 * The market itself, which leads the tape. TradingView's free widgets carry the US indexes only as
 * these brokers' prices, which stream in real time; US stocks come 15 minutes late and are marked "D".
 */
const MARKET: Record<string, string> = {
	"FOREXCOM:SPXUSD": "SPX",
	"FOREXCOM:NSXUSD": "NDX",
	"CAPITALCOM:VIX": "VIX",
	"BITSTAMP:BTCUSD": "BTC",
};
/** Tickers after the market: the ones Tradely's posts name most, or these when that can't be read. */
const TAPE_TICKERS = 12;
const USUAL_TICKERS = ["SPY", "QQQ", "NVDA", "TSLA", "AAPL", "MU", "AMD"];

/** How long TradingView has to draw before the strip closes. */
const LOAD_MS = 10_000;

/** Pages that ask for reading, sign-in or consent keep moving prices and outside scripts away. */
const QUIET = /^\/(?:learn\/|auth\/|connect\/)/u;

async function tapeSymbols(): Promise<string> {
	const posted = (await loadTickerIndex())
		.map((item) => listedSymbol(item.ticker))
		.filter((symbol) => symbol !== null && !(symbol in MARKET))
		.slice(0, TAPE_TICKERS);
	const stocks = posted.length > 0 ? posted : USUAL_TICKERS.map(listedSymbol);
	return [...Object.keys(MARKET), ...stocks].join(",");
}

/**
 * TradingView's ticker tape across the top of the site, above the header, which stays when the tape
 * scrolls away. Resting on a ticker opens its chart, whose button goes to Tradely's page for it. The strip holds its height from the first
 * paint, and closes when TradingView can't be reached.
 */
export function MarketTape() {
	const { pathname } = useLocation();
	return QUIET.test(pathname) ? null : <Tape />;
}

function Tape() {
	const holder = useRef<HTMLDivElement>(null);
	const [failed, setFailed] = useState(false);
	const { resolvedTheme } = useTheme();
	const { locale, t } = useI18n();
	const navigate = useNavigate();
	const [language] = useState(locale === "zh" ? "zh_CN" : "en");
	const theme = resolvedTheme === "dark" ? "dark" : "light";

	useEffect(() => {
		const element = holder.current;
		if (!element) return;
		let live = true;
		setFailed(false);
		const fail = () => live && setFailed(true);
		const timer = setTimeout(fail, LOAD_MS);
		Promise.all([tapeSymbols(), loadTradingView("tv-ticker-tape", language)])
			.then(([symbols]) => {
				if (!live) return;
				const tape = document.createElement("tv-ticker-tape");
				tape.setAttribute("symbols", symbols);
				tape.setAttribute("theme", theme);
				tape.setAttribute("item-size", "compact");
				tape.setAttribute("hide-chart", "");
				tape.setAttribute("show-hover", "");
				tape.setAttribute("transparent", "");
				if (matchMedia("(prefers-reduced-motion: reduce)").matches)
					tape.setAttribute("disable-scroll", "");
				tape.addEventListener("tv-widget-ready", () => {
					clearTimeout(timer);
					// A slow network can draw it after the strip closed.
					if (live) setFailed(false);
				});
				tape.addEventListener("tv-link-open", (event) => {
					const { symbol } = (event as CustomEvent).detail?.context ?? {};
					// The line under the tape is TradingView's own link and keeps its address.
					if (typeof symbol !== "string") return;
					event.preventDefault();
					const ticker = MARKET[symbol] ?? symbol.split(":").at(-1);
					if (ticker)
						void navigate({
							to: "/tickers/$symbol",
							params: { symbol: ticker },
						});
				});
				element.replaceChildren(tape);
			})
			.catch(() => {
				clearTimeout(timer);
				fail();
			});
		return () => {
			live = false;
			clearTimeout(timer);
			element.replaceChildren();
		};
	}, [theme, language, navigate]);

	return (
		<section
			aria-label={t("nav.tickerTape")}
			className="market-tape"
			hidden={failed}
			ref={holder}
		/>
	);
}
