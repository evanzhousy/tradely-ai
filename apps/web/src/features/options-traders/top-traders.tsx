import { ArrowUpRightIcon } from "lucide-react";

import { useAnalytics } from "@/analytics/context";

import { analyticsPlatform } from "./analytics";
import { PlatformIcon } from "./brand-icons";
import { formatCompact, formatHandle, type TraderProfile } from "./model";
import { TraderAvatar } from "./trader-avatar";
import { useUiText } from "./ui-text";

/**
 * The first screen's answer: the X traders whose best post in this window drew the most views.
 * Views measure attention, not accuracy. Each row opens that trader's profile.
 */
export function MostViewedTraders({ traders }: { traders: TraderProfile[] }) {
	const { capture } = useAnalytics();
	const { t, lang } = useUiText();
	if (traders.length === 0) return null;
	return (
		<section
			aria-labelledby="most-viewed-title"
			className="flex flex-col gap-3"
		>
			<h2
				id="most-viewed-title"
				lang={lang}
				className="font-mono text-muted-foreground text-xs uppercase tracking-wider"
			>
				{t("optionsTraders.mostViewed")}
			</h2>
			<ol className="trader-surface top-traders">
				{traders.map((trader) => {
					const topViews =
						trader.topViews === null
							? null
							: t("optionsTraders.topPostViews", {
									count: formatCompact(trader.topViews),
								});
					return (
						<li key={trader.handle}>
							<a
								href={trader.profileUrl}
								target="_blank"
								rel="noopener noreferrer"
								className="top-trader-row"
								onClick={() =>
									capture("options_profile_opened", {
										surface: "options_traders",
										placement: "top_five",
										platform: analyticsPlatform(trader.platform),
										handle: trader.handle,
										rank: trader.rank,
									})
								}
							>
								<TraderAvatar profile={trader} size={40} />
								<span className="min-w-0 flex-1">
									<span className="block truncate font-semibold leading-tight">
										{trader.name}
									</span>
									<span className="mt-0.5 block truncate text-muted-foreground text-xs">
										<span className="inline-flex items-center gap-1 align-middle font-mono">
											<PlatformIcon platform={trader.platform} size={11} />
											{formatHandle(trader)}
										</span>
									</span>
									{/* On a phone the views line sits under the handle, so the name keeps its width. */}
									{topViews ? (
										<span
											lang={lang}
											className="mt-0.5 block font-mono text-muted-foreground text-xs tabular-nums sm:hidden"
										>
											{topViews}
										</span>
									) : null}
								</span>
								{topViews ? (
									<span
										lang={lang}
										className="hidden shrink-0 text-end font-mono text-muted-foreground text-xs tabular-nums sm:block"
									>
										{topViews}
									</span>
								) : null}
								<ArrowUpRightIcon
									aria-hidden="true"
									size={16}
									className="hidden shrink-0 text-muted-foreground sm:block"
								/>
								<span className="sr-only">(opens X profile)</span>
							</a>
						</li>
					);
				})}
			</ol>
		</section>
	);
}
