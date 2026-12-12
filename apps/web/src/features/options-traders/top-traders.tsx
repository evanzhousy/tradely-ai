import { ArrowUpRightIcon } from "lucide-react";

import { useAnalytics } from "@/analytics/context";

import { analyticsPlatform } from "./analytics";
import { PlatformIcon } from "./brand-icons";
import { formatCompact, formatHandle, type TraderProfile } from "./model";
import { TraderAvatar } from "./trader-avatar";

/** The answer a visitor came for, on the first screen: each row opens that trader's profile. */
export function TopTraders({ traders }: { traders: TraderProfile[] }) {
	const { capture } = useAnalytics();
	return (
		<ol className="trader-surface top-traders">
			{traders.map((trader) => (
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
						<span className="w-6 shrink-0 font-mono text-muted-foreground text-sm tabular-nums">
							{String(trader.rank).padStart(2, "0")}
						</span>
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
								{trader.focus?.length ? ` · ${trader.focus.join(", ")}` : null}
							</span>
						</span>
						{trader.followers != null ? (
							<span className="shrink-0 font-mono text-sm tabular-nums">
								{formatCompact(trader.followers)}
								<span className="sr-only"> followers</span>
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
			))}
		</ol>
	);
}
