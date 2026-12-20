import { createFileRoute } from "@tanstack/react-router";
import { Badge } from "@tradely/ui/components/badge";
import { InteractiveHoverLink } from "@tradely/ui/components/interactive-hover-button";
import { AppLink } from "@/components/app-link";
import { BrandOwl } from "@/components/brand-owl";
import { CourseCatalog } from "@/components/course-catalog";
import { PageIntro } from "@/components/page-intro";
import { PlacementCheck } from "@/components/placement-check";
import { TradingFlowLabs } from "@/components/tradingflow-lab";
import { courseModules } from "@/content/syllabus";
import { getLocalizedCourse } from "@/i18n/course";
import { useI18n } from "@/i18n/provider";
import { pageHead } from "@/seo/pages";

export const Route = createFileRoute("/courses/tradingflow-foundations")({
	head: ({ matches }) => pageHead("/courses/tradingflow-foundations", matches),
	component: CoursePage,
});

function CoursePage() {
	const { locale, t } = useI18n();
	const course = getLocalizedCourse(locale);
	const freeLessons = course.lessons;
	const startLesson = course.lessons[0];
	// Lesson numbers per path, derived from the ordered catalog so copy never goes stale.
	const pathRange = (path: "start" | "core") => {
		const numbers = course.lessons.flatMap((lesson, index) =>
			courseModules.find((module) => module.id === lesson.moduleId)?.path ===
			path
				? [index + 1]
				: [],
		);
		return numbers.length ? `${numbers[0]}–${numbers.at(-1)}` : null;
	};
	const startRange = pathRange("start");
	const coreRange = pathRange("core");
	return (
		<main className="page-shell">
			<PageIntro
				eyebrow={t("course.practiceBadge")}
				title={course.title}
				description={course.description}
				aside={
					<div className="course-progress-card">
						<div className="mb-5 flex items-center justify-between gap-3 font-medium text-sm">
							<BrandOwl pose="welcome" size={80} />
							{locale === "zh" ? "免费课程" : "Free course"}
						</div>
						<p className="text-muted-foreground text-sm leading-6">
							{locale === "zh"
								? "全部课程免费开放，无需注册。练习随做随查，不保存记录。"
								: "Every lesson is free with no sign-up. Practice is checked as you go and nothing is saved."}
						</p>
					</div>
				}
			>
				<div className="flex flex-wrap items-center gap-4">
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
					<Badge variant="secondary">
						{t("course.freeLessons", { count: freeLessons.length })}
					</Badge>
				</div>
				<dl className="course-facts">
					<div>
						<dt>{t("home.statLessons")}</dt>
						<dd>{course.lessons.length}</dd>
					</div>
					<div>
						<dt>{locale === "zh" ? "学习模块" : "Learning modules"}</dt>
						<dd>{courseModules.length}</dd>
					</div>
				</dl>
			</PageIntro>
			<div className="flex flex-col gap-2 text-muted-foreground text-sm">
				<p>
					{locale === "zh"
						? `${startRange ? `完全零基础？从第 ${startRange} 课开始。` : ""}核心路径（第 ${coreRange} 课）：合约 → 价格驱动因素（希腊值与隐含波动率）→ 选择并下一笔交易。之后是四个可按任意顺序学习的深入分支：解读成交流与研究；波动率、敞口与市场结构；投资组合；以及在 TradingFlow 中构建工作流。先修提示是学习建议，不新增访问锁。`
						: `${startRange ? `New to markets and options? Start with lessons ${startRange}. ` : ""}Core path (lessons ${coreRange}): contracts → what moves a price (Greeks and implied volatility) → choosing and placing a trade. Then four deeper branches, in any order: reading option flow and research; volatility, exposure and market structure; portfolios; and workflows in TradingFlow. Prerequisites guide learning; they do not add access locks.`}
				</p>
				<p>
					{locale === "zh"
						? "本课程教你理解期权如何运作，以及下单前如何核实一笔交易；不告诉你该做哪笔交易或承担多少风险。"
						: "This course teaches how options work and how to check a trade before you place it. It does not tell you which trades to place or how much to risk."}
				</p>
			</div>
			<PlacementCheck />
			<CourseCatalog
				groupByModule
				caption={t("course.curriculumDescription")}
				lessons={course.lessons}
			/>
			<TradingFlowLabs />
		</main>
	);
}
