import { buttonVariants } from "@tradely/ui/components/button";
import { ArrowRightIcon, ExternalLinkIcon } from "lucide-react";
import { useAnalytics } from "@/analytics/context";
import { AppLink } from "@/components/app-link";
import { CLAUDE_DIRECTORY_URL } from "@/content/connector";
import { mcpLessonSlugs } from "@/content/mcp-lessons";
import { getLocalizedCourse } from "@/i18n/course";
import { useI18n } from "@/i18n/provider";
import { LessonInfographic } from "./lesson-infographic";

const ANNOUNCEMENT_SLUG = "tradely-lessons-in-claude";

/** The home page's note that Tradely's lessons also play inside Claude, through its connector. */
export function LandingClaudeConnector() {
	const { capture } = useAnalytics();
	const { locale, t } = useI18n();
	const lessons = mcpLessonSlugs.flatMap((slug) => {
		const lesson = getLocalizedCourse(locale).lessons.find(
			(item) => item.slug === slug,
		);
		return lesson ? [lesson] : [];
	});
	const opened = (
		destination: "claude_directory" | "connector_page" | "blog_post",
	) => capture("connector_link_opened", { surface: "home", destination });
	return (
		<section
			className="observatory-container grid gap-10 py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center lg:gap-16"
			aria-labelledby="home-claude-title"
		>
			<div className="flex flex-col gap-6">
				<p className="observatory-label">
					<span />
					{t("home.claudeLabel")}
				</p>
				<h2
					id="home-claude-title"
					className="font-semibold text-3xl text-display"
				>
					{t("home.claudeTitle")}
				</h2>
				<p className="max-w-xl text-muted-foreground leading-7">
					{t("home.claudeDescription")}
				</p>
				<figure className="max-w-xl rounded-2xl border border-border bg-card px-5 py-4">
					<figcaption className="font-mono text-muted-foreground text-xs">
						{t("home.claudeAskLabel")}
					</figcaption>
					<blockquote className="mt-1.5 font-medium leading-7">
						“{t("home.claudeAsk")}”
					</blockquote>
				</figure>
				<div className="flex flex-wrap items-center gap-3">
					<a
						href={CLAUDE_DIRECTORY_URL}
						target="_blank"
						rel="noopener noreferrer"
						className={buttonVariants({ size: "lg" })}
						onClick={() => opened("claude_directory")}
					>
						{t("home.claudeOpen")}
						<ExternalLinkIcon
							data-icon="inline-end"
							aria-hidden="true"
							size={15}
						/>
						<span className="sr-only"> {t("home.newTab")}</span>
					</a>
					<AppLink
						to="/connector"
						className={buttonVariants({ variant: "outline", size: "lg" })}
						onClick={() => opened("connector_page")}
					>
						{t("home.claudeSetup")}
					</AppLink>
				</div>
				<AppLink
					to="/blog/$postSlug"
					params={{ postSlug: ANNOUNCEMENT_SLUG }}
					className="observatory-text-link w-fit"
					onClick={() => opened("blog_post")}
				>
					{t("home.claudeAnnouncement")}
					{locale === "zh" ? <span className="text-xs">（英文）</span> : null}
					<ArrowRightIcon size={15} aria-hidden="true" />
				</AppLink>
			</div>
			<div className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5 sm:p-6">
				<div className="guide-visual" aria-hidden="true">
					<LessonInfographic
						subject="what-options-are"
						locale={locale}
						motionEnabled={false}
					/>
				</div>
				<h3 className="font-semibold text-lg">
					{t("home.claudeLessonsTitle")}
				</h3>
				<ol className="flex flex-col divide-y divide-border">
					{lessons.map((lesson) => (
						<li key={lesson.slug}>
							<AppLink
								to="/learn/$lessonSlug"
								params={{ lessonSlug: lesson.slug }}
								className="plain-link flex min-h-11 w-full items-center justify-between gap-3 py-2 text-sm underline-offset-4 hover:underline"
							>
								{lesson.title}
								<ArrowRightIcon
									size={15}
									aria-hidden="true"
									className="shrink-0 text-muted-foreground"
								/>
							</AppLink>
						</li>
					))}
				</ol>
				<p className="text-muted-foreground text-sm leading-6">
					{t("home.claudeOtherLessons")}
				</p>
			</div>
		</section>
	);
}
