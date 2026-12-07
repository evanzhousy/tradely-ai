import { createFileRoute } from "@tanstack/react-router";
import { buttonVariants } from "@tradely/ui/components/button";
import { InteractiveHoverLink } from "@tradely/ui/components/interactive-hover-button";
import { Link as HeroLink } from "@tradely/ui/components/link";
import {
	ArrowDownIcon,
	ArrowRightIcon,
	BookOpenIcon,
	ScanLineIcon,
	WorkflowIcon,
} from "lucide-react";
import { AppLink } from "@/components/app-link";
import { GuideCards } from "@/components/guide-cards";
import { LandingClaudeConnector } from "@/components/landing-claude-connector";
import { LandingCurriculum } from "@/components/landing-curriculum";
import { LandingLessonSample } from "@/components/landing-lesson-sample";
import { useLandingMotion } from "@/components/landing-motion";
import { LandingPlatformFeatures } from "@/components/landing-platform-features";
import { LandingStudyMaterials } from "@/components/landing-study-materials";
import { LearningProgressCounts } from "@/components/learning-progress";
import { TradingFlowLabs } from "@/components/tradingflow-lab";
import { getLearningPath } from "@/content/course";
import { courseModules } from "@/content/syllabus";
import { useCourseProgress } from "@/features/learning/course-progress";
import { getLocalizedCourse } from "@/i18n/course";
import { useI18n } from "@/i18n/provider";
import { pageHead } from "@/seo/pages";
import { organizationStructuredData } from "@/seo/structured-data";

export const Route = createFileRoute("/")({
	head: ({ matches }) => ({
		...pageHead("/", matches),
		scripts: [organizationStructuredData()],
	}),
	component: HomeComponent,
});

// The core path, then the branches, in lesson order: flow and research, then models and portfolios.
const stages = [
	{
		start: "stocks-and-prices",
		end: "selling-covered-options",
		title: "home.pathOne",
		description: "home.pathOneDescription",
		icon: BookOpenIcon,
		image: "owl-options-evidence-purple",
		imageWidth: 1402,
	},
	{
		start: "execution-counterparties",
		end: "audit-market-recap",
		title: "home.pathTwo",
		description: "home.pathTwoDescription",
		icon: WorkflowIcon,
		image: "owl-research-process-purple",
		imageWidth: 1192,
	},
	{
		start: "dealers-and-hedging",
		end: "portfolio-exposure",
		title: "home.pathThree",
		description: "home.pathThreeDescription",
		icon: ScanLineIcon,
		image: "owl-greeks-explorer-purple",
		imageWidth: 1162,
	},
] as const;

function HomeComponent() {
	const landingRef = useLandingMotion();
	const progress = useCourseProgress();
	const { locale, t } = useI18n();
	const course = getLocalizedCourse(locale);
	const freeLessons = course.lessons;
	const startLesson = getLearningPath(course.lessons, "start")[0];
	const previewCount = freeLessons.length;
	return (
		<main ref={landingRef} className="observatory landing-notebook">
			<section className="landing-hero" aria-labelledby="landing-heading">
				<div className="landing-hero-stage">
					{startLesson ? <LandingStudyMaterials lesson={startLesson} /> : null}
					<div className="landing-hero-copy">
						<p className="observatory-label">
							<span />
							{t("home.openingLabel")}
						</p>
						<h1 id="landing-heading">
							<span>{t("home.titleRead")}</span>
							<span>{t("home.titleVerify")}</span>
						</h1>
						<p className="landing-intro">{t("home.intro")}</p>
						<div className="landing-hero-actions">
							{startLesson ? (
								<InteractiveHoverLink
									// The page's one hero call to action takes the xl size.
									size="xl"
									className="self-start"
									render={
										<AppLink
											to="/learn/$lessonSlug"
											params={{ lessonSlug: startLesson.slug }}
										/>
									}
								>
									{t("home.startFree")}
								</InteractiveHoverLink>
							) : null}
							<HeroLink
								href="#lesson-sample-stage"
								className="observatory-text-link"
							>
								<BookOpenIcon size={16} aria-hidden="true" />
								{t("home.seeInside")}
							</HeroLink>
						</div>
						<p className="landing-free-note">
							{startLesson
								? t("home.freeNote")
								: t("course.freeLessons", { count: previewCount })}
						</p>
					</div>
				</div>
				<div className="landing-proof observatory-container">
					<div className="desk-stat-strip landing-stats">
						<div className="desk-stat">
							<p className="desk-stat-value">
								{course.lessons.length}
								<span>{t("home.statLessons")}</span>
							</p>
						</div>
						<div className="desk-stat">
							<p className="desk-stat-value">
								{courseModules.length}
								<span>{t("home.statModules")}</span>
							</p>
						</div>
						<div className="desk-stat">
							<p className="desk-stat-value">
								{previewCount}
								<span>{t("home.statPreview")}</span>
							</p>
						</div>
						<div className="desk-stat">
							<p className="desk-stat-value">
								{progress.pending || progress.unavailable
									? "—"
									: `${progress.completed}/${progress.total}`}
								<span>{t("home.statProgress")}</span>
							</p>
							<p className="landing-progress-note min-h-10">
								{progress.pending || progress.unavailable
									? progress.pending
										? locale === "zh"
											? "正在加载进度…"
											: "Loading progress…"
										: t("complete.unavailable")
									: progress.signedIn
										? t("progress.synced")
										: t("progress.signInToSync")}
							</p>
							{progress.unavailable ? (
								<button
									type="button"
									className="text-sm underline"
									onClick={progress.retry}
								>
									{t("common.retry")}
								</button>
							) : null}
						</div>
					</div>
					{progress.signedIn && !progress.unavailable ? (
						<LearningProgressCounts
							summary={progress.learning}
							locale={locale}
						/>
					) : null}
					<p className="landing-partner-note">{t("home.partnerDisclosure")}</p>
				</div>
			</section>
			<LandingLessonSample />
			<LandingClaudeConnector />
			<section
				className="observatory-container flex flex-col gap-6 py-12"
				aria-labelledby="home-guides-title"
				data-landing-reveal=".bento-card"
			>
				<h2
					id="home-guides-title"
					className="font-semibold text-3xl text-display"
				>
					{t("home.guidesTitle")}
				</h2>
				<p className="max-w-2xl text-muted-foreground leading-7">
					{t("home.guidesDescription")}
				</p>
				<GuideCards />
			</section>
			<section
				className="landing-path observatory-container"
				aria-labelledby="path-heading"
			>
				<div className="landing-path-heading">
					<div>
						<p className="observatory-label">{t("home.pathLabel")}</p>
						<h2 id="path-heading">{t("home.pathTitle")}</h2>
					</div>
					<HeroLink href="#curriculum" className="observatory-text-link">
						{t("home.explore")}
						<ArrowDownIcon size={15} aria-hidden="true" />
					</HeroLink>
				</div>
				<ol className="landing-path-stages" data-landing-reveal=":scope > li">
					{stages.map((stage) => {
						const first = course.lessons.findIndex(
							(lesson) => lesson.slug === stage.start,
						);
						const last = course.lessons.findIndex(
							(lesson) => lesson.slug === stage.end,
						);
						if (first < 0 || last < first) return null;
						const Icon = stage.icon;
						return (
							<li key={stage.start}>
								<HeroLink href={`#lesson-${stage.start}`}>
									<img
										className="landing-stage-art"
										src={`/brand/banners/${stage.image}-card.webp`}
										alt=""
										width={stage.imageWidth}
										height={724}
										loading="lazy"
										decoding="async"
									/>
									<div className="landing-stage-meta">
										<Icon size={21} aria-hidden="true" />
										<span>
											{t("home.lessonRange", {
												first: String(first + 1).padStart(2, "0"),
												last: String(last + 1).padStart(2, "0"),
											})}
										</span>
										<ArrowRightIcon size={16} aria-hidden="true" />
									</div>
									<h3>{t(stage.title)}</h3>
									<p>{t(stage.description)}</p>
								</HeroLink>
							</li>
						);
					})}
				</ol>
			</section>
			<div
				className="landing-study-section"
				data-landing-reveal=".platform-bento > .bento-card"
			>
				<div className="observatory-container">
					<TradingFlowLabs />
				</div>
				<LandingPlatformFeatures />
			</div>
			<section
				id="curriculum"
				className="observatory-curriculum observatory-container"
			>
				<div className="observatory-section-heading">
					<div>
						<p className="observatory-label">{t("home.curriculumLabel")}</p>
						<h2>{t("home.curriculumTitle")}</h2>
					</div>
					<p>{t("home.curriculumIntro", { count: course.lessons.length })}</p>
				</div>
				<LandingCurriculum
					progressStatus={progress.status}
					learning={progress.learning}
					lessons={course.lessons}
					completedIds={progress.records
						.filter((record) => record.completedAt)
						.map((record) => record.lessonId)}
					caption={
						progress.pending
							? locale === "zh"
								? "正在加载进度…"
								: "Loading progress…"
							: progress.unavailable
								? t("complete.unavailable")
								: t("progress.completedLabel", {
										completed: progress.completed,
										total: progress.total,
									})
					}
				/>
				<div className="observatory-access">
					<div>
						<h3>{t("home.accessTitle")}</h3>
						<p>{t("home.accessDescription", { count: previewCount })}</p>
					</div>
					<AppLink
						to="/courses/tradingflow-foundations"
						className={buttonVariants({ variant: "outline", size: "lg" })}
					>
						{t("home.accessLink")}
						<ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
					</AppLink>
				</div>
			</section>
			{/* The page's closing call to action: content, so in main, not the footer. */}
			<section
				className="observatory-finale observatory-finale--closing"
				aria-labelledby="home-finale-title"
			>
				<div className="landing-finale-symbol" aria-hidden="true">
					↗
				</div>
				<div className="observatory-finale-copy">
					<p className="observatory-label">{t("home.finaleLabel")}</p>
					<h2 id="home-finale-title">{t("home.finaleTitle")}</h2>
					<p>{t("home.finaleDescription")}</p>
					{startLesson ? (
						<InteractiveHoverLink
							size="lg"
							render={
								<AppLink
									to="/learn/$lessonSlug"
									params={{ lessonSlug: startLesson.slug }}
								/>
							}
						>
							{t("home.startFree")}
						</InteractiveHoverLink>
					) : null}
				</div>
			</section>
		</main>
	);
}
