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
	type TradersPageData,
} from "./model";
import {
	FreshnessPanel,
	NoNewPosts,
	noNewPostsSince,
	OpenOptionTrades,
	RemovalContact,
	recordedDate,
	SourceUnavailableNotice,
} from "./snapshot-ui";
import { MostViewedTraders } from "./top-traders";
import { TraderDirectory } from "./trader-directory";

const TITLE = "Traders to follow";
const DESCRIPTION =
	"Public X posts from the last 21 days on technicals, fundamentals and options flow, and the traders who wrote them. Sorted by views, which measure attention, not accuracy.";

function Freshness({
	snapshot,
	postsThrough,
}: {
	snapshot: PostSnapshot;
	postsThrough: string | null;
}) {
	const { freshness } = snapshot;
	return (
		<FreshnessPanel
			freshness={freshness}
			dates={[
				...(freshness.dataSyncedAt
					? [recordedDate("Last read", freshness.dataSyncedAt)]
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
			These dates describe the posts on this page, across all languages.
		</FreshnessPanel>
	);
}

function Disclaimer() {
	return (
		<p className="text-muted-foreground text-xs leading-relaxed">
			Educational and informational only, not financial advice. Inclusion is not
			an endorsement. Reddit karma is not tracked, and post metrics change over
			time. See the{" "}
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

export function OptionsTradersPage({ data }: { data: TradersPageData }) {
	if (data.state === "ready") return <TradersPage snapshot={data.snapshot} />;
	return (
		<main lang="en" className="page-shell options-traders-page">
			<EnglishOnlyNote />
			<PageIntro
				eyebrow="Who to read"
				title={TITLE}
				description={DESCRIPTION}
				className="options-traders-intro"
			>
				<div className="flex flex-wrap gap-3">
					<OpenOptionTrades surface="options_traders" variant="outline" />
				</div>
			</PageIntro>
			<SourceUnavailableNotice state={data.state} />
			<Disclaimer />
		</main>
	);
}

function TradersPage({ snapshot }: { snapshot: LiveSnapshot }) {
	// The store builds the trader list from the same read as its posts, so the two always agree.
	const profiles: readonly TraderProfile[] = snapshot.profiles ?? [];
	const postsThrough = latestPostAt(snapshot.posts);
	const staleSince = noNewPostsSince(snapshot.freshness, postsThrough);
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
			body: "Every author with a visible post in the last 21 days. Replies, hidden rows and posts that don't match their X link are left out.",
		},
		{
			title: "How posts are ordered",
			body: "By views on X, at most three posts per author. Views measure attention, not trading returns; inclusion is not an endorsement.",
		},
		{
			title: "Where the data comes from",
			body: "TradingFlow collects public X and Reddit posts by automated search; Tradely checks each against its own link.",
		},
	];

	return (
		<main lang="en" className="page-shell options-traders-page">
			<EnglishOnlyNote />
			<PageIntro
				eyebrow="Who to read"
				title={TITLE}
				description={DESCRIPTION}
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

			{staleSince ? <NoNewPosts since={staleSince} /> : null}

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
				<Freshness snapshot={snapshot} postsThrough={postsThrough} />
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

			<Disclaimer />
		</main>
	);
}
