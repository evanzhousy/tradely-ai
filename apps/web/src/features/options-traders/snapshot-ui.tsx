import { buttonVariants } from "@tradely/ui/components/button";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "@tradely/ui/components/empty";
import { ExternalLinkIcon } from "lucide-react";
import type { ReactNode } from "react";

import { useAnalytics } from "@/analytics/context";
import type { OptionsTradersSurface } from "@/analytics/events";
import { AppLink } from "@/components/app-link";
import { useI18n } from "@/i18n/provider";
import { formatDay, formatMoment, formatRange } from "./feed-ui";
import type { SnapshotFreshness } from "./model";
import { useUiText } from "./ui-text";

/** After this long without a newer post, a page says the source has stopped adding them. */
const STALE_AFTER_MS = 3 * 86_400_000;

/**
 * The newest post's time when it is more than three days older than the read that found it, so the
 * page can say the list is old. Measured against the read, not the clock, so server and browser agree.
 */
export function noNewPostsSince(
	freshness: SnapshotFreshness,
	postsThrough: string | null,
): string | null {
	if (!postsThrough || !freshness.dataSyncedAt) return null;
	return Date.parse(freshness.dataSyncedAt) - Date.parse(postsThrough) >
		STALE_AFTER_MS
		? postsThrough
		: null;
}

/**
 * One short line at the head of the filter bar's note, just above the posts, so a reader knows the
 * list is old before reading it and the first post still starts on a phone's first screen.
 */
export function NoNewPosts({ since }: { since: string }) {
	const { t, lang } = useUiText();
	const { locale } = useI18n();
	return (
		<span
			role="status"
			lang={lang}
			className="block font-medium text-foreground"
		>
			{t("optionsTraders.noNewPostsSince", {
				date: formatDay(since, locale),
			})}
		</span>
	);
}

/** No read has passed yet, or there is no source here: the page says so rather than show nothing. */
export function SourceUnavailableNotice({
	state,
}: {
	state: "unavailable" | "unconfigured";
}) {
	return (
		<Empty role="status" className="trader-surface">
			<EmptyHeader>
				<EmptyTitle>
					{state === "unconfigured"
						? "No source configured"
						: "This list is unavailable right now"}
				</EmptyTitle>
				<EmptyDescription>
					{state === "unconfigured"
						? "This copy of the site can't read Tradely Posts, so there is nothing to list."
						: "Tradely reads it live from its source and will try again within a minute."}
				</EmptyDescription>
			</EmptyHeader>
		</Empty>
	);
}

/**
 * One date in the freshness panel, formatted in the page's language when it renders: a moment, or a
 * range of days; null when none was recorded.
 */
export type FreshnessDate =
	| { label: string; at: string | null }
	| { label: string; range: { from: string; to: string } | null };

export const isDelayed = ({ status }: SnapshotFreshness) =>
	status === "failed" || status === "partial";

export function FreshnessPanel({
	freshness,
	dates,
	children,
}: {
	freshness: SnapshotFreshness;
	dates: readonly FreshnessDate[];
	children: ReactNode;
}) {
	const { t, lang } = useUiText();
	const { locale } = useI18n();
	// Chinese sentences follow one another without a space.
	const space = lang ? "" : " ";
	return (
		<div className="flex flex-col gap-2">
			<dl
				aria-label="Data freshness"
				className="flex flex-wrap gap-x-10 gap-y-4"
			>
				{dates.map((date) => (
					<div key={date.label} className="min-w-0">
						<dt className="font-mono text-muted-foreground text-xs">
							{date.label}
						</dt>
						<dd lang={lang} className="mt-1 font-medium text-sm">
							{"range" in date ? (
								date.range ? (
									formatRange(date.range.from, date.range.to, locale)
								) : (
									t("optionsTraders.notRecorded")
								)
							) : date.at ? (
								<time dateTime={date.at}>{formatMoment(date.at, locale)}</time>
							) : (
								t("optionsTraders.notRecorded")
							)}
						</dd>
					</div>
				))}
			</dl>
			{isDelayed(freshness) ? (
				<p role="status" lang={lang} className="text-sm">
					<strong>{t("optionsTraders.refreshDelayed")}</strong>
					{space}
					{t("optionsTraders.showingLastRead")}
					{freshness.lastAttemptedAt
						? `${space}${t("optionsTraders.lastAttempt", {
								time: formatMoment(freshness.lastAttemptedAt, locale),
							})}`
						: null}
				</p>
			) : null}
			<p className="text-muted-foreground text-xs leading-relaxed">
				{children}
			</p>
		</div>
	);
}

const REMOVAL_EMAIL = "support@tradely.ai";

/** Both directory pages name real people, so each says how to be taken off. */
export function RemovalContact() {
	return (
		<>
			To ask for a profile or post to be removed, email{" "}
			<a
				href={`mailto:${REMOVAL_EMAIL}`}
				className="trader-link underline underline-offset-4"
			>
				{REMOVAL_EMAIL}
			</a>
			.
		</>
	);
}

/** The X pages' closing note: what the list is and isn't, and how to be taken off it. */
export function Disclaimer() {
	return (
		<p className="text-muted-foreground text-xs leading-relaxed">
			Educational and informational only, not financial advice. Inclusion is not
			an endorsement, and post metrics change over time. See the{" "}
			<AppLink
				to="/risk-disclosure"
				className="trader-link underline underline-offset-4"
			>
				risk disclosure
			</AppLink>
			. <RemovalContact />
		</p>
	);
}

export function OpenOptionTrades({
	surface,
	variant,
}: {
	surface: OptionsTradersSurface;
	variant: "default" | "outline";
}) {
	const { capture } = useAnalytics();
	return (
		<a
			href={`https://app.tradingflow.com/app/option-trades/live?utm_source=tradely&utm_medium=${surface}`}
			target="_blank"
			rel="noopener noreferrer"
			onClick={() =>
				capture("tradingflow_link_opened", { surface, tool: "Option Trades" })
			}
			className={buttonVariants({ variant })}
		>
			Open Option Trades
			<ExternalLinkIcon aria-hidden="true" size={14} className="ms-1.5" />
		</a>
	);
}
