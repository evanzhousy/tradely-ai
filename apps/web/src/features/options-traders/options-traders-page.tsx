import { buttonVariants } from "@tradely/ui/components/button";
import { ArrowDownIcon } from "lucide-react";
import { useMemo } from "react";
import { AppLink } from "@/components/app-link";
import { EnglishOnlyNote } from "@/components/english-only-note";
import { PageIntro } from "@/components/page-intro";
import { PlatformIcon } from "./brand-icons";
import {
	attachAuthors,
	formatDateRange,
	formatMetricsChecked,
	type LiveSnapshot,
	latestPostAt,
	mostViewedTraders,
	PLATFORMS,
	type PostSnapshot,
	type TraderProfile,
} from "./model";
import { savedProfiles, savedSnapshot } from "./saved-data";
import {
	FreshnessPanel,
	OpenOptionTrades,
	RemovalContact,
	recordedDate,
	useLatestSnapshot,
} from "./snapshot-ui";
import { MostViewedTraders } from "./top-traders";
import { TraderDirectory } from "./trader-directory";

const FEED_PATH = "/api/options-traders";

function Freshness({
	snapshot,
	postsThrough,
}: {
	snapshot: PostSnapshot;
	postsThrough: string | null;
}) {
	const { freshness } = snapshot;
	const savedThrough = latestPostAt(savedSnapshot.posts);
	// Only a later post counts: the live feed answers with a new object even when nothing changed.
	const newer =
		freshness.status === "success" &&
		postsThrough !== null &&
		(savedThrough === null ||
			Date.parse(postsThrough) > Date.parse(savedThrough));
	return (
		<FreshnessPanel
			freshness={freshness}
			dates={[
				// A sync that was never recorded is not a date to show.
				...(freshness.dataSyncedAt
					? [recordedDate("Data synced", freshness.dataSyncedAt)]
					: []),
				recordedDate("Posts through", postsThrough),
				{
					label: "Metrics checked",
					dateTime: null,
					text: formatMetricsChecked(snapshot.posts) ?? "Not recorded",
				},
				...(freshness.sourceUpdatedAt
					? [recordedDate("Source updated", freshness.sourceUpdatedAt)]
					: []),
			]}
		>
			These dates describe the saved posts across all languages.
			{newer ? " Newer posts were added when this page loaded." : ""}
		</FreshnessPanel>
	);
}

export function OptionsTradersPage() {
	const snapshot = useLatestSnapshot<LiveSnapshot>(savedSnapshot, FEED_PATH);
	// The feed builds the trader list from the same read as its posts, so the two always agree.
	const profiles: readonly TraderProfile[] = snapshot.profiles ?? savedProfiles;
	const posts = useMemo(
		() => attachAuthors(profiles, snapshot.posts),
		[profiles, snapshot.posts],
	);
	const mostViewed = useMemo(() => mostViewedTraders(profiles), [profiles]);
	const platformCounts = PLATFORMS.map((platform) => ({
		...platform,
		count: profiles.filter((profile) => profile.platform === platform.id)
			.length,
	}));

	const method = [
		{
			title: "Who is included",
			body: `The directory lists ${profiles.length} traders: everyone with a public post in our collection from the last three weeks on X or the last 30 days on Reddit. Replies are left out, and a hidden post doesn't count.`,
		},
		{
			title: "How the order works",
			body: "Traders on X come first, ordered by the views on their most-viewed post in the window, then by how many posts they have, then by handle. Reddit users follow, ordered by the upvotes on their top post. Views and upvotes measure attention, not accuracy, and the order does not measure trading returns.",
		},
		{
			title: "Where the data comes from",
			body: "We keep this directory with TradingFlow, our practice partner, which collects a weekday digest of public X posts through an automated search of X. Each week we re-read each post's views, likes and reposts from a public mirror of X, and each post keeps the date its numbers were read.",
		},
	];

	return (
		<main lang="en" className="page-shell options-traders-page">
			<EnglishOnlyNote />
			<PageIntro
				eyebrow="Who to read"
				title="Options traders to follow"
				description={`${profiles.length} traders on X and Reddit, from their public posts of the last few weeks. Most-viewed first.`}
				aside={<MostViewedTraders traders={mostViewed} />}
				className="options-traders-intro"
			>
				<div className="flex flex-wrap gap-3">
					<a href="#directory" className={buttonVariants()}>
						See all {profiles.length} traders
						<ArrowDownIcon aria-hidden="true" size={16} />
					</a>
					<OpenOptionTrades surface="options_traders" variant="outline" />
				</div>
				<p className="max-w-[65ch] text-muted-foreground text-xs leading-relaxed">
					Views measure attention, not trading returns; inclusion is not an
					endorsement or financial advice. Option Trades is part of TradingFlow,
					a separate product that needs its own account and a free trial or paid
					plan.
				</p>
			</PageIntro>

			<nav aria-label="On this page" className="flex flex-wrap gap-2">
				{[
					{ href: "#directory", label: `All ${profiles.length} profiles` },
					...platformCounts.map((platform) => ({
						href: `#${platform.anchor}`,
						label: `${platform.label} · ${platform.count}`,
						platform: platform.id,
					})),
					{ href: "#most-viewed-posts", label: "Most-viewed posts" },
					{ href: "#method", label: "Method" },
				].map((link) => (
					<a
						key={link.href}
						href={link.href}
						className={buttonVariants({ variant: "outline", size: "sm" })}
					>
						{"platform" in link ? (
							<PlatformIcon platform={link.platform} size={13} />
						) : null}
						{link.label}
					</a>
				))}
			</nav>

			<TraderDirectory
				profiles={profiles}
				posts={posts}
				embeds={snapshot.embeds}
				windowLabel={formatDateRange(
					snapshot.digestWindow.from,
					snapshot.digestWindow.to,
				)}
			/>

			<section
				id="method"
				aria-labelledby="method-title"
				className="trader-section"
			>
				<h2 id="method-title" className="trader-section-title">
					How this list is built
				</h2>
				<Freshness
					snapshot={snapshot}
					postsThrough={latestPostAt(snapshot.posts)}
				/>
				<div className="grid gap-4 md:grid-cols-3">
					{method.map((step) => (
						<article key={step.title} className="trader-surface p-6">
							<h3 className="font-semibold text-lg">{step.title}</h3>
							<p className="mt-2 text-muted-foreground text-sm leading-relaxed">
								{step.body}
							</p>
						</article>
					))}
				</div>
			</section>

			<section
				aria-labelledby="check-title"
				className="trader-surface flex flex-col items-start gap-4 p-8"
			>
				<h2 id="check-title" className="font-semibold text-2xl tracking-tight">
					Check a print yourself
				</h2>
				<p className="max-w-[65ch] text-muted-foreground text-sm leading-relaxed sm:text-base">
					Most of these posts name a strike, an open-interest change or a gamma
					wall. Tradely's free course teaches you how to read one, and
					TradingFlow's Option Trades tape shows the prints behind a claim.
				</p>
				<div className="flex flex-wrap gap-3">
					<AppLink
						to="/courses/tradingflow-foundations"
						className={buttonVariants({ variant: "outline" })}
					>
						Explore the curriculum
					</AppLink>
					<OpenOptionTrades surface="options_traders" variant="default" />
				</div>
			</section>

			<p className="text-muted-foreground text-xs leading-relaxed">
				Educational and informational only, not financial advice. Inclusion is
				not an endorsement. Reddit karma is not tracked, and post metrics change
				over time. See the{" "}
				<AppLink
					to="/risk-disclosure"
					className="trader-link underline underline-offset-4"
				>
					risk disclosure
				</AppLink>
				. <RemovalContact />
			</p>
		</main>
	);
}
