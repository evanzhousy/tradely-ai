import { cn } from "@tradely/ui/lib/utils";
import { ArrowUpRightIcon } from "lucide-react";

import { useAnalytics } from "@/analytics/context";
import type { OptionsTradersSurface } from "@/analytics/events";

import { analyticsPlatform } from "./analytics";
import { PlatformIcon } from "./brand-icons";
import {
	formatCompact,
	formatDate,
	formatHandle,
	languageLabel,
	type PostSummary,
	platformOf,
	profileAnchor,
	type TraderProfile,
} from "./model";
import { TraderAvatar } from "./trader-avatar";

type RosterPlacement = {
	surface: OptionsTradersSurface;
	placement: "directory" | "contributors";
};

function TraderCard({
	profile,
	summary,
	surface,
	placement,
}: RosterPlacement & {
	profile: TraderProfile;
	summary?: PostSummary;
}) {
	const { capture } = useAnalytics();
	const platform = platformOf(profile);
	// A count says when it was read, so an old number never passes for a new one.
	const countDate = profile.followersAsOf
		? formatDate(profile.followersAsOf)
		: null;
	const reach =
		profile.platform === "reddit.com"
			? profile.topLikes === null
				? null
				: `top ${formatCompact(profile.topLikes)} upvotes`
			: profile.topViews === null
				? null
				: `top ${formatCompact(profile.topViews)} views`;
	// A quiet account's usual pace is history, not what a reader should expect now.
	const cadence = profile.cadence
		? `${profile.activity === "Active" ? "Posts" : "Used to post"} ${profile.cadence.toLowerCase()}`
		: null;
	return (
		<li
			id={profileAnchor(profile)}
			data-trader-profile
			className="trader-surface flex min-w-0 scroll-mt-24 flex-col gap-3 p-6"
		>
			<div className="flex items-center justify-between gap-4">
				{profile.rank ? (
					<span
						role="img"
						aria-label={`Rank ${profile.rank}`}
						className={cn(
							"flex size-9 shrink-0 items-center justify-center rounded-full bg-muted font-mono font-semibold text-sm tabular-nums",
							profile.rank <= 3 && "trader-rank-podium",
						)}
					>
						{String(profile.rank).padStart(2, "0")}
					</span>
				) : (
					<span className="inline-flex items-center gap-1.5 font-mono text-muted-foreground text-xs">
						<PlatformIcon platform={profile.platform} size={12} />
						{platform.label}
					</span>
				)}
				{profile.followers != null && platform.audience ? (
					<span className="font-mono text-muted-foreground text-xs">
						<span className="font-semibold text-foreground text-sm tabular-nums">
							{formatCompact(profile.followers)}
						</span>{" "}
						{platform.audience}
						{countDate ? (
							<span className="block text-right">as of {countDate}</span>
						) : null}
					</span>
				) : null}
			</div>

			<div className="flex min-w-0 items-center gap-3">
				<TraderAvatar profile={profile} size={48} />
				<div className="min-w-0">
					<h3 className="font-semibold text-lg leading-tight [overflow-wrap:anywhere]">
						{profile.name}
					</h3>
					<a
						href={profile.profileUrl}
						target="_blank"
						rel="noopener noreferrer"
						className="trader-link mt-0.5 inline-flex w-fit items-center gap-1 font-mono text-sm [overflow-wrap:anywhere]"
						onClick={() =>
							capture("options_profile_opened", {
								surface,
								placement,
								platform: analyticsPlatform(profile.platform),
								handle: profile.handle,
								rank: profile.rank,
							})
						}
					>
						<PlatformIcon platform={profile.platform} size={13} />
						{formatHandle(profile)}
						<ArrowUpRightIcon aria-hidden="true" size={14} />
						<span className="sr-only">(opens {platform.label} profile)</span>
					</a>
				</div>
			</div>

			{profile.description ? (
				<p className="text-muted-foreground text-sm leading-relaxed">
					{profile.description}
				</p>
			) : null}

			<p className="text-muted-foreground text-xs">
				{[
					profile.activity,
					...profile.languages.map(languageLabel),
					profile.type === "institutional" ? "Fund / desk" : null,
				]
					.filter(Boolean)
					.join(" · ")}
			</p>

			{profile.focus?.length ? (
				<p className="font-mono text-foreground/80 text-xs leading-relaxed">
					<span className="sr-only">Focus: </span>
					{profile.focus.join(" · ")}
				</p>
			) : null}

			<p className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-2 text-muted-foreground text-xs">
				{cadence ? <span>{cadence}</span> : null}
				{summary ? (
					<>
						{cadence ? <span aria-hidden="true">·</span> : null}
						<a
							href={`#post-${summary.topPostId}`}
							className="trader-link font-medium"
						>
							{summary.count} saved {summary.count === 1 ? "post" : "posts"} ·{" "}
							{summary.topViews === null
								? "views not recorded"
								: `top ${formatCompact(summary.topViews)} views`}
						</a>
					</>
				) : profile.postCount > 0 ? (
					<>
						{cadence ? <span aria-hidden="true">·</span> : null}
						<span>
							{profile.postCount} {profile.postCount === 1 ? "post" : "posts"}{" "}
							in this window{reach ? ` · ${reach}` : ""}
						</span>
					</>
				) : null}
			</p>
		</li>
	);
}

/** The cards to show, already filtered and cut to what the reader asked to see. */
export function TraderRoster({
	profiles,
	summaries,
	surface,
	placement,
}: RosterPlacement & {
	profiles: readonly TraderProfile[];
	summaries: ReadonlyMap<string, PostSummary>;
}) {
	return (
		<ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{profiles.map((profile) => (
				<TraderCard
					key={profileAnchor(profile)}
					profile={profile}
					summary={
						profile.platform === "x.com"
							? summaries.get(profile.handle)
							: undefined
					}
					surface={surface}
					placement={placement}
				/>
			))}
		</ol>
	);
}
