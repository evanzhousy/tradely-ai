import { useNavigate } from "@tanstack/react-router";
import { cn } from "@tradely/ui/lib/utils";
import { SearchIcon } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { useI18n } from "@/i18n/provider";
import { loadTickerIndex, type TickerCount } from "@/lib/ticker-index";
import { canTag, TradingViewTag } from "./tradingview-tag";

/** Suggestions shown at once. */
const MAX_SUGGESTIONS = 8;
const SYMBOL = /^[A-Z0-9.]{1,10}$/;

const normal = (value: string) =>
	value.trim().toUpperCase().replace(/^\$/u, "");

/**
 * A suggestion's name: TradingView's tag (logo, symbol, day's move) once it has drawn, the plain ticker
 * until then and wherever TradingView can't show one. The row takes every click, and its hidden text
 * names it to screen readers.
 */
function SuggestionTicker({ ticker }: { ticker: string }) {
	const [ready, setReady] = useState(false);
	return (
		<span className="relative flex h-[34px] items-center">
			<span
				className={
					ready
						? "sr-only"
						: "flex h-full items-center rounded-full bg-foreground/5 px-3 font-medium"
				}
			>
				{ticker}
			</span>
			{canTag(ticker) ? (
				<span
					aria-hidden="true"
					className={cn(
						"pointer-events-none",
						!ready && "invisible absolute start-0",
					)}
				>
					<TradingViewTag ticker={ticker} onReady={setReady} />
				</span>
			) : null}
		</span>
	);
}

/**
 * A ticker search like a charting site's: type a symbol, pick a suggestion (or press Enter) and its
 * ticker page opens. Suggestions are the tickers Tradely has posts for, prefix matches first. "/"
 * focuses the box from anywhere on the page.
 */
export function SymbolSearch({
	className,
	onNavigate,
	shortcut = false,
}: {
	className?: string;
	onNavigate?: () => void;
	/** Whether "/" focuses this box; only one box on a page should take it. */
	shortcut?: boolean;
}) {
	const { t } = useI18n();
	const navigate = useNavigate();
	const id = useId();
	const input = useRef<HTMLInputElement>(null);
	const [items, setItems] = useState<TickerCount[]>([]);
	const [query, setQuery] = useState("");
	const [open, setOpen] = useState(false);
	const [active, setActive] = useState(0);

	useEffect(() => {
		if (!shortcut) return;
		const onKey = (event: KeyboardEvent) => {
			if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey)
				return;
			const target = event.target as HTMLElement | null;
			if (
				target?.isContentEditable ||
				["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "")
			)
				return;
			event.preventDefault();
			input.current?.focus();
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [shortcut]);

	const symbol = normal(query);
	const suggestions = useMemo(() => {
		if (!symbol) return [];
		const starts = items.filter((item) => item.ticker.startsWith(symbol));
		const contains = items.filter(
			(item) => !item.ticker.startsWith(symbol) && item.ticker.includes(symbol),
		);
		// Prefix matches by how often they're named, but the exact symbol first.
		starts.sort(
			(a, b) =>
				Number(b.ticker === symbol) - Number(a.ticker === symbol) ||
				b.posts - a.posts,
		);
		return [...starts, ...contains].slice(0, MAX_SUGGESTIONS);
	}, [items, symbol]);

	function go(ticker: string) {
		setQuery("");
		setOpen(false);
		input.current?.blur();
		onNavigate?.();
		void navigate({ to: "/tickers/$symbol", params: { symbol: ticker } });
	}

	function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
		if (event.key === "ArrowDown" && suggestions.length > 0) {
			event.preventDefault();
			setOpen(true);
			setActive((current) => (current + 1) % suggestions.length);
		} else if (event.key === "ArrowUp" && suggestions.length > 0) {
			event.preventDefault();
			setOpen(true);
			setActive(
				(current) => (current - 1 + suggestions.length) % suggestions.length,
			);
		} else if (event.key === "Enter") {
			event.preventDefault();
			const picked = open ? suggestions[active] : undefined;
			if (picked) go(picked.ticker);
			else if (SYMBOL.test(symbol)) go(symbol);
		} else if (event.key === "Escape") {
			if (open) {
				event.preventDefault();
				setOpen(false);
			} else {
				setQuery("");
				input.current?.blur();
			}
		}
	}

	const listId = `${id}-list`;
	const showList = open && symbol.length > 0;
	const postsLabel = (count: number) =>
		count === 1
			? t("nav.symbolSearchOnePost")
			: t("nav.symbolSearchPosts", { count });

	return (
		<div className={cn("symbol-search relative", className)}>
			<SearchIcon
				aria-hidden="true"
				className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
			/>
			<input
				ref={input}
				type="text"
				role="combobox"
				aria-label={t("nav.symbolSearch")}
				aria-expanded={showList}
				aria-controls={listId}
				aria-autocomplete="list"
				aria-activedescendant={
					showList && suggestions[active]
						? `${id}-${suggestions[active].ticker}`
						: undefined
				}
				autoComplete="off"
				autoCapitalize="characters"
				spellCheck={false}
				placeholder={t("nav.symbolSearchPlaceholder")}
				value={query}
				onFocus={() => {
					void loadTickerIndex().then(setItems);
					if (query) setOpen(true);
				}}
				onChange={(event) => {
					setQuery(event.target.value);
					setActive(0);
					setOpen(true);
				}}
				onBlur={() => setOpen(false)}
				onKeyDown={onKeyDown}
				// Search text stays out of session replays as well as events.
				className="ph-no-capture h-9 w-full min-w-0 rounded-xl border border-border bg-background/70 ps-8 pe-8 font-mono text-foreground text-sm uppercase placeholder:font-sans placeholder:text-muted-foreground placeholder:normal-case focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
			/>
			{shortcut ? (
				<span
					aria-hidden="true"
					className="pointer-events-none absolute end-2 top-1/2 -translate-y-1/2 rounded border border-border px-1.5 font-mono text-[11px] text-muted-foreground"
				>
					/
				</span>
			) : null}
			<div
				id={listId}
				role="listbox"
				aria-label={t("nav.symbolSearch")}
				hidden={!showList}
				className="absolute end-0 top-full z-50 mt-1 w-full min-w-[17rem] overflow-hidden rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg"
			>
				{suggestions.map((item, index) => (
					<div
						key={item.ticker}
						id={`${id}-${item.ticker}`}
						role="option"
						tabIndex={-1}
						aria-selected={index === active}
						// Picking happens before the input's blur closes the list.
						onMouseDown={(event) => {
							event.preventDefault();
							go(item.ticker);
						}}
						onMouseEnter={() => setActive(index)}
						className={cn(
							"flex cursor-pointer items-center justify-between gap-3 rounded-lg px-1.5 py-1 pe-2.5 text-sm",
							index === active && "bg-muted",
						)}
					>
						<SuggestionTicker ticker={item.ticker} />
						<span className="text-muted-foreground text-xs tabular-nums">
							{postsLabel(item.posts)}
						</span>
					</div>
				))}
				{suggestions.length === 0 && SYMBOL.test(symbol) ? (
					<p className="px-2.5 py-2 text-muted-foreground text-sm">
						{t("nav.symbolSearchNone", { symbol })}
					</p>
				) : null}
			</div>
		</div>
	);
}
