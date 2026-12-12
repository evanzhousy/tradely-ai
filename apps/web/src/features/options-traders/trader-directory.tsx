import { useLocation } from "@tanstack/react-router";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "@tradely/ui/components/empty";
import { useEffect, useMemo, useRef, useState } from "react";

import { useAnalytics } from "@/analytics/context";
import type { OptionsListFilter } from "@/analytics/events";

import { analyticsPlatformFilter } from "./analytics";
import { PlatformIcon } from "./brand-icons";
import { ActionButton, FilterSelect, SearchField } from "./controls";
import {
	availableLanguages,
	DEFAULT_FILTERS,
	type DirectoryFilters,
	embeddedPosts,
	formatCompact,
	formatMetricsChecked,
	INITIAL_POST_ROWS,
	INITIAL_TRADERS,
	type LiveSnapshot,
	languageLabel,
	MAX_EMBEDS,
	MAX_POSTS_PER_AUTHOR,
	MAX_SAVED_POSTS,
	PLATFORMS,
	type PostWithAuthor,
	profileAnchor,
	selectDirectory,
	summarizePosts,
	type TraderProfile,
} from "./model";
import { FeaturedPosts, PostsTable } from "./saved-posts";
import { TopicEmpty, TopicTabs, topicCounts } from "./topic-tabs";
import { TraderRoster } from "./trader-roster";
import { useUiText } from "./ui-text";

/** The smallest multiple of `step` that shows the item at `index`. */
const limitFor = (index: number, step: number) =>
	Math.ceil((index + 1) / step) * step;

/** One set of controls selects the profiles, the saved posts and every count on the page. */
export function TraderDirectory({
	profiles,
	posts,
	windowLabel,
	embeds,
}: {
	profiles: readonly TraderProfile[];
	posts: readonly PostWithAuthor[];
	windowLabel: string;
	embeds?: LiveSnapshot["embeds"];
}) {
	const { capture } = useAnalytics();
	const { t, lang } = useUiText();
	const [filters, setFilters] = useState(DEFAULT_FILTERS);
	const [traderLimit, setTraderLimit] = useState(INITIAL_TRADERS);
	const [postLimit, setPostLimit] = useState(INITIAL_POST_ROWS);
	const lastSearch = useRef("");
	const hash = useLocation({
		select: (location) => location.hash.toLowerCase(),
	});

	const languages = useMemo(
		() => availableLanguages(profiles, posts),
		[profiles, posts],
	);
	const selected = useMemo(
		() => selectDirectory(profiles, posts, filters),
		[profiles, posts, filters],
	);
	// The tabs sit over the trader list, so each counts traders; Reddit traders have no saved
	// posts here, and a post count would read 0 above a list of them.
	const counts = useMemo(
		() =>
			topicCounts(
				(topic) =>
					selectDirectory(profiles, posts, { ...filters, topic }).profiles
						.length,
			),
		[profiles, posts, filters],
	);
	const shownProfiles = selected.profiles.slice(0, traderLimit);
	const moreTraders = Math.min(
		INITIAL_TRADERS,
		selected.profiles.length - shownProfiles.length,
	);
	const morePosts = Math.min(
		INITIAL_POST_ROWS,
		selected.posts.length - postLimit,
	);
	const summaries = useMemo(
		() => summarizePosts(selected.posts),
		[selected.posts],
	);

	const totalViews = selected.posts.reduce(
		(total, post) => total + (post.views ?? 0),
		0,
	);
	const unmeasured = selected.posts.filter((post) => post.views === null);
	// The embeds are the window's most-viewed posts; the filters narrow them, never add others.
	const embedded = useMemo(() => embeddedPosts(posts), [posts]);
	const featured = useMemo(() => {
		const matching = new Set(selected.posts.map((post) => post.id));
		return embedded.filter((post) => matching.has(post.id));
	}, [embedded, selected.posts]);

	// A link to a profile, platform or post reveals its target even when filters or "Show more"
	// left it out.
	useEffect(() => {
		if (!hash) return;
		const platform = PLATFORMS.find((item) => item.anchor === hash);
		const profile = profiles.find((item) => profileAnchor(item) === hash);
		const post = posts.find((item) => `post-${item.id}` === hash);
		if (!platform && !profile && !post) return;
		if (!platform && document.getElementById(hash)) return;
		const next = { ...DEFAULT_FILTERS, platform: platform?.id ?? "all" };
		const shown = selectDirectory(profiles, posts, next);
		setFilters(next);
		if (profile) {
			const index = shown.profiles.findIndex(
				(item) => profileAnchor(item) === hash,
			);
			setTraderLimit(
				Math.max(INITIAL_TRADERS, limitFor(index, INITIAL_TRADERS)),
			);
		}
		if (post) {
			const index = shown.posts.findIndex((item) => item.id === post.id);
			setPostLimit(
				Math.max(INITIAL_POST_ROWS, limitFor(index, INITIAL_POST_ROWS)),
			);
		}
	}, [hash, profiles, posts]);

	// Scroll once the change has committed, when a target that was left out has layout.
	// biome-ignore lint/correctness/useExhaustiveDependencies: filters and limits decide what can be scrolled to.
	useEffect(() => {
		if (!hash) return;
		document.getElementById(hash)?.scrollIntoView();
	}, [hash, filters, traderLimit, postLimit]);

	// A search counts once the visitor pauses typing; its text never leaves the page.
	const searched = filters.query.trim();
	const searchProfiles = selected.profiles.length;
	const searchPosts = selected.posts.length;
	useEffect(() => {
		if (!searched) {
			lastSearch.current = "";
			return;
		}
		if (searched === lastSearch.current) return;
		const timer = window.setTimeout(() => {
			lastSearch.current = searched;
			capture("options_list_filtered", {
				surface: "options_traders",
				filter: "search",
				matching_profiles: searchProfiles,
				matching_posts: searchPosts,
			});
		}, 1000);
		return () => window.clearTimeout(timer);
	}, [capture, searched, searchProfiles, searchPosts]);

	function changeFilters(
		next: DirectoryFilters,
		filter: OptionsListFilter,
		value?: string,
	) {
		setFilters(next);
		setTraderLimit(INITIAL_TRADERS);
		setPostLimit(INITIAL_POST_ROWS);
		if (filter !== "search") {
			const matching = selectDirectory(profiles, posts, next);
			capture("options_list_filtered", {
				surface: "options_traders",
				filter,
				...(value === undefined ? {} : { value }),
				matching_profiles: matching.profiles.length,
				matching_posts: matching.posts.length,
			});
		}
		// Lets a later click on the same anchor navigate and reveal it again.
		if (window.location.hash) {
			window.history.replaceState(
				window.history.state,
				"",
				window.location.pathname + window.location.search,
			);
		}
	}
	const clearFilters = () => changeFilters(DEFAULT_FILTERS, "clear");

	return (
		<>
			<section
				id="roster"
				aria-labelledby="roster-title"
				className="trader-section"
			>
				<div className="flex flex-wrap items-end justify-between gap-3">
					<h2 id="roster-title" className="trader-section-title">
						Find traders to follow
					</h2>
					<p className="font-mono text-muted-foreground text-xs">
						Traders on{" "}
						{PLATFORMS.map((platform) => platform.label).join(" and ")}
					</p>
				</div>
				<div
					id="directory"
					className="relative flex scroll-mt-24 flex-col gap-6"
				>
					{PLATFORMS.map((platform) => (
						<span
							key={platform.id}
							id={platform.anchor}
							className="absolute scroll-mt-24"
						/>
					))}
					<div data-trader-controls className="flex flex-col gap-5">
						<TopicTabs
							value={filters.topic}
							counts={counts}
							onChange={(topic) =>
								changeFilters({ ...filters, topic }, "topic", topic)
							}
						/>
						<div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
							<SearchField
								label="Search profiles"
								placeholder="Name or handle"
								value={filters.query}
								className="col-span-2 lg:col-span-1"
								onChange={(query) =>
									changeFilters({ ...filters, query }, "search")
								}
							/>
							<FilterSelect
								label="Content language"
								value={filters.language}
								options={[
									{ value: "all", label: "All languages" },
									...languages.map((language) =>
										language === "other"
											? {
													value: language,
													label: t("optionsTraders.languageOther"),
													lang,
												}
											: { value: language, label: languageLabel(language) },
									),
								]}
								onChange={(language) =>
									changeFilters({ ...filters, language }, "language", language)
								}
							/>
							<FilterSelect
								label="Platform"
								value={filters.platform}
								options={[
									{ value: "all", label: "All platforms" },
									...PLATFORMS.map((platform) => ({
										value: platform.id,
										label: platform.label,
										icon: <PlatformIcon platform={platform.id} size={13} />,
									})),
								]}
								onChange={(platform) =>
									changeFilters(
										{ ...filters, platform },
										"platform",
										analyticsPlatformFilter(platform),
									)
								}
							/>
						</div>
						<div className="flex flex-wrap items-center justify-between gap-3">
							<p
								role="status"
								aria-live="polite"
								aria-atomic="true"
								className="text-muted-foreground text-sm"
							>
								{selected.profiles.length}{" "}
								{selected.profiles.length === 1 ? "profile" : "profiles"} ·{" "}
								{selected.posts.length} saved{" "}
								{selected.posts.length === 1 ? "post" : "posts"}
							</p>
							<ActionButton size="sm" onClick={clearFilters}>
								Clear filters
							</ActionButton>
						</div>
					</div>
					<p className="text-muted-foreground text-xs leading-relaxed">
						A trader's topics and languages are those of their posts in this
						window, as our collection files them; "Other or not recorded" covers
						a language it doesn't name and a post without one. Saved posts are
						filtered by their own topic and language.
					</p>
					<noscript>
						<style>{"[data-trader-controls]{display:none}"}</style>
						<p className="text-muted-foreground text-sm">
							The first {INITIAL_TRADERS} profiles are shown. Enable JavaScript
							to search, filter and see the rest.
						</p>
					</noscript>
					<TraderRoster
						profiles={shownProfiles}
						summaries={summaries}
						surface="options_traders"
						placement="directory"
					/>
					{moreTraders > 0 ? (
						<div data-trader-controls>
							<ActionButton
								lang={lang}
								onClick={() =>
									setTraderLimit((limit) => limit + INITIAL_TRADERS)
								}
							>
								{t("optionsTraders.showMoreTraders", { count: moreTraders })}
							</ActionButton>
						</div>
					) : null}
					{selected.profiles.length === 0 && filters.topic !== "all" ? (
						<TopicEmpty topic={filters.topic} />
					) : selected.profiles.length === 0 ? (
						<Empty>
							<EmptyHeader>
								<EmptyTitle>No matching profiles</EmptyTitle>
								<EmptyDescription>
									Try a different name or language, or clear the filters.
								</EmptyDescription>
							</EmptyHeader>
							<ActionButton onClick={clearFilters}>Clear filters</ActionButton>
						</Empty>
					) : null}
				</div>
			</section>

			<section
				id="most-viewed-posts"
				aria-labelledby="posts-title"
				className="trader-section"
			>
				<div className="flex flex-col gap-2">
					<h2 id="posts-title" className="trader-section-title">
						Most-viewed posts
					</h2>
					<p className="max-w-3xl text-muted-foreground text-sm leading-relaxed">
						{selected.posts.length} matching saved X{" "}
						{selected.posts.length === 1 ? "post" : "posts"} from{" "}
						{summaries.size} {summaries.size === 1 ? "trader" : "traders"},
						covering {windowLabel}.{" "}
						{selected.posts.length > unmeasured.length
							? `Known view counts total ${formatCompact(totalViews)}${
									unmeasured.length > 0
										? `; ${unmeasured.length} ${unmeasured.length === 1 ? "post has" : "posts have"} no recorded view count`
										: ""
								}. `
							: "No view counts are recorded for this selection. "}
						{selected.posts.length > 0
							? `Metrics were checked ${formatMetricsChecked(selected.posts) ?? "at the per-post times below"}. `
							: ""}
						This recorded selection follows the profile and language filters; it
						is not every post by these accounts. Up to {MAX_SAVED_POSTS} of the
						window's most-viewed posts are saved, at most {MAX_POSTS_PER_AUTHOR}{" "}
						per trader, and replies are left out.
					</p>
					<p className="max-w-3xl text-muted-foreground text-sm leading-relaxed">
						Posts are shown as written. Some promote the author's paid rooms,
						newsletters or trade alerts; Tradely has not reviewed or endorsed
						any of them. The window's {MAX_EMBEDS} most-viewed posts also appear
						as X embeds drawn from X's public post data; their images, and any
						video you play, load from X.
					</p>
				</div>
				{featured.length > 0 ? (
					<div className="flex flex-col gap-4">
						<h3 lang={lang} className="font-semibold text-xl">
							{t("optionsTraders.embedsTitle")}
						</h3>
						<FeaturedPosts posts={featured} embeds={embeds} />
					</div>
				) : null}
				{selected.posts.length > 0 ? (
					<div className="flex flex-col gap-4">
						<h3 className="font-semibold text-xl">
							All {selected.posts.length} matching{" "}
							{selected.posts.length === 1 ? "post" : "posts"}
						</h3>
						<PostsTable posts={selected.posts.slice(0, postLimit)} />
						{morePosts > 0 ? (
							<div data-trader-controls>
								<ActionButton
									lang={lang}
									onClick={() =>
										setPostLimit((limit) => limit + INITIAL_POST_ROWS)
									}
								>
									{t("optionsTraders.showMorePosts", { count: morePosts })}
								</ActionButton>
							</div>
						) : null}
					</div>
				) : filters.topic !== "all" ? (
					<TopicEmpty topic={filters.topic} />
				) : (
					<Empty>
						<EmptyHeader>
							<EmptyTitle>No saved posts match these filters</EmptyTitle>
							<EmptyDescription>
								Try all languages or clear the filters. A profile can have a
								recorded language without a saved post in that language.
							</EmptyDescription>
						</EmptyHeader>
						<ActionButton onClick={clearFilters}>
							Clear post filters
						</ActionButton>
					</Empty>
				)}
			</section>
		</>
	);
}
