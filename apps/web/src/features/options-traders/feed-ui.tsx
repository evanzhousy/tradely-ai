import { cn } from "@tradely/ui/lib/utils";
import type { ReactNode } from "react";

import { AppLink } from "@/components/app-link";
import type { Locale, MessageKey } from "@/i18n/messages";
import { useI18n } from "@/i18n/provider";
import type { TradeKind } from "./feed-model";
import { formatDate, formatDateRange, formatRecordedTime } from "./model";
import { useUiText } from "./ui-text";

/** A UTC day in the reader's language: "Dec 11, 2026", or 2026年12月11日, built as formatRange is. */
export function formatDay(value: string, locale: Locale): string {
	if (locale !== "zh") return formatDate(value);
	const date = new Date(value);
	return `${date.getUTCFullYear()}年${date.getUTCMonth() + 1}月${date.getUTCDate()}日`;
}

/**
 * A UTC time in the reader's language: "Dec 14, 2026, 3:05 PM UTC", or 2026年12月14日 15:05 UTC. A
 * date-only value ("2026-12-11") stays a day, as formatRecordedTime keeps it.
 */
export function formatMoment(value: string, locale: Locale): string {
	if (locale !== "zh") return formatRecordedTime(value);
	if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
		return formatDay(`${value}T00:00:00Z`, locale);
	}
	const date = new Date(value);
	const pad = (part: number) => String(part).padStart(2, "0");
	return `${formatDay(value, locale)} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())} UTC`;
}

/** A post's day in the reader's language, for the dates on cards and embeds. */
export function useFormatDay() {
	const { locale } = useI18n();
	return (value: string) => formatDay(value, locale);
}

/**
 * A date range in the reader's language: "Nov 23 – Dec 11, 2026", or 2026年11月23日至12月11日. Built from
 * UTC parts rather than a Chinese date format, so the server and every browser print the same text.
 */
export function formatRange(from: string, to: string, locale: Locale): string {
	if (locale !== "zh") return formatDateRange(from, to);
	const parts = (value: string) => {
		const date = new Date(value);
		return [
			date.getUTCFullYear(),
			date.getUTCMonth() + 1,
			date.getUTCDate(),
		] as const;
	};
	const [fromYear, fromMonth, fromDay] = parts(from);
	const [toYear, toMonth, toDay] = parts(to);
	const start = `${fromYear}年${fromMonth}月${fromDay}日`;
	if (fromYear === toYear && fromMonth === toMonth && fromDay === toDay) {
		return start;
	}
	return `${start}至${fromYear === toYear ? "" : `${toYear}年`}${toMonth}月${toDay}日`;
}

/** One filter: its name, then its chips, which scroll sideways on a phone instead of wrapping. */
export function ChipRow({
	label,
	children,
	footer,
}: {
	label: string;
	children: ReactNode;
	/** Shown under the chips, such as the meaning of the chosen one. */
	footer?: ReactNode;
}) {
	const { lang } = useUiText();
	// The legend names the group for a screen reader; the visible label sits beside the chips, which a
	// rendered legend can't.
	return (
		<fieldset className="feed-filter">
			<legend lang={lang} className="sr-only">
				{label}
			</legend>
			<span aria-hidden="true" lang={lang} className="feed-filter-label">
				{label}
			</span>
			<div className="min-w-0 flex-1">
				<div lang={lang} className="feed-chips">
					{children}
				</div>
				{footer}
			</div>
		</fieldset>
	);
}

export function Chip({
	pressed,
	onClick,
	count,
	mono,
	children,
	describedBy,
}: {
	pressed: boolean;
	onClick: () => void;
	count?: number;
	/** Tickers read as codes. */
	mono?: boolean;
	children: ReactNode;
	describedBy?: string;
}) {
	return (
		<button
			type="button"
			aria-pressed={pressed}
			aria-describedby={describedBy}
			onClick={onClick}
			className="feed-chip"
		>
			<span className={cn(mono && "font-mono")}>{children}</span>
			{count === undefined ? null : (
				<span className="feed-chip-count">{count}</span>
			)}
		</button>
	);
}

/** A card beside or under the feed, headed in the reader's language. */
export function FeedPanel({
	title,
	subtitle,
	children,
	className,
	titleId,
}: {
	title: string;
	subtitle?: string;
	children: ReactNode;
	className?: string;
	titleId: string;
}) {
	const { lang } = useUiText();
	return (
		<section
			aria-labelledby={titleId}
			className={cn("trader-surface feed-panel", className)}
		>
			<h2 id={titleId} lang={lang} className="feed-panel-title">
				{title}
			</h2>
			{subtitle ? (
				<p lang={lang} className="-mt-1 mb-2 text-muted-foreground text-xs">
					{subtitle}
				</p>
			) : null}
			{children}
		</section>
	);
}

/**
 * Each kind of trade a chip files posts under, with a plain one-line meaning for a new option
 * trader and the lesson that teaches it.
 */
export const KIND_TEXT: Record<
	TradeKind,
	{ label: MessageKey; definition: MessageKey; lesson: string }
> = {
	Flow: {
		label: "optionsTraders.kindFlow",
		definition: "optionsTraders.defineFlow",
		lesson: "unusual-activity",
	},
	IV: {
		label: "optionsTraders.kindIV",
		definition: "optionsTraders.defineIV",
		lesson: "implied-realized-volatility",
	},
	"0DTE": {
		label: "optionsTraders.kind0DTE",
		definition: "optionsTraders.define0DTE",
		lesson: "zero-dte",
	},
	Spread: {
		label: "optionsTraders.kindSpread",
		definition: "optionsTraders.defineSpread",
		lesson: "first-spread-trade",
	},
	Call: {
		label: "optionsTraders.kindCall",
		definition: "optionsTraders.defineCall",
		lesson: "what-options-are",
	},
	Put: {
		label: "optionsTraders.kindPut",
		definition: "optionsTraders.definePut",
		lesson: "what-options-are",
	},
};

/** A kind's meaning and its lesson, in the reader's language. */
export function KindMeaning({
	kind,
	id,
	className,
}: {
	kind: TradeKind;
	id?: string;
	className?: string;
}) {
	const { t, lang } = useUiText();
	const text = KIND_TEXT[kind];
	return (
		<span id={id} lang={lang} className={className}>
			<strong className="font-semibold text-foreground">{t(text.label)}</strong>
			{lang ? "：" : ": "}
			{t(text.definition)}
			{lang ? "" : " "}
			<AppLink
				to="/learn/$lessonSlug"
				params={{ lessonSlug: text.lesson }}
				className="trader-link kind-lesson-link whitespace-nowrap font-medium text-foreground underline underline-offset-4"
			>
				{t("optionsTraders.lesson")} →
			</AppLink>
		</span>
	);
}

/**
 * Without JavaScript the chips, selects and Show more do nothing, so they are hidden and the
 * reader is told how many posts they see. The bar's own sentence about the posts stays.
 */
export function NoScriptNote({ count }: { count: number }) {
	const { t, lang } = useUiText();
	return (
		<noscript>
			<style>
				{
					".feed-filters > :is(fieldset, .feed-selects), [data-trader-controls]:not(.feed-filters) { display: none }"
				}
			</style>
			<p lang={lang} className="text-muted-foreground text-sm">
				{t("optionsTraders.noscriptPosts", { count })}
			</p>
		</noscript>
	);
}
