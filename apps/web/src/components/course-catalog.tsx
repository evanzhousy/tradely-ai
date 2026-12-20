import { Button } from "@tradely/ui/components/button";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@tradely/ui/components/empty";
import { Field, FieldLabel } from "@tradely/ui/components/field";
import { Link as HeroLink } from "@tradely/ui/components/link";
import {
	NativeSelect,
	NativeSelectOption,
} from "@tradely/ui/components/native-select";
import { SearchField } from "@tradely/ui/components/search-field";
import { type ComponentProps, useId, useState } from "react";
import type { Lesson } from "@/content/course";
import { courseModules } from "@/content/syllabus";
import { useActiveSection } from "@/hooks/use-active-section";
import { useI18n } from "@/i18n/provider";
import { BrandOwl } from "./brand-owl";
import { LandingCurriculum } from "./landing-curriculum";

export function filterCatalog(lessons: readonly Lesson[], query: string) {
	const search = query.trim().toLocaleLowerCase();
	return lessons.filter(
		(lesson) =>
			!search ||
			`${lesson.title} ${lesson.summary} ${lesson.category}`
				.toLocaleLowerCase()
				.includes(search),
	);
}

export function CourseCatalog(props: ComponentProps<typeof LandingCurriculum>) {
	const { locale } = useI18n();
	const id = useId();
	const [query, setQuery] = useState("");
	const [moduleId, setModuleId] = useState("all");
	const lessons = filterCatalog(props.lessons, query).filter(
		(lesson) => moduleId === "all" || lesson.moduleId === moduleId,
	);
	const activeModule = useActiveSection(
		courseModules
			.filter((module) =>
				lessons.some((lesson) => lesson.moduleId === module.id),
			)
			.map((module) => `module-${module.id}`),
	);
	return (
		<div className="flex flex-col gap-6">
			<div className="catalog-tools">
				<div>
					<p className="catalog-count" role="status">
						{locale === "zh"
							? `显示 ${lessons.length} / ${props.lessons.length} 节课`
							: `${lessons.length} of ${props.lessons.length} lessons`}
					</p>
				</div>
				<Field className="catalog-module-field">
					<FieldLabel htmlFor={`${id}-module`}>
						{locale === "zh" ? "学习模块" : "Learning module"}
					</FieldLabel>
					<NativeSelect
						aria-label={locale === "zh" ? "学习模块" : "Learning module"}
						id={`${id}-module`}
						value={moduleId}
						onChange={(event) => setModuleId(event.target.value)}
					>
						<NativeSelectOption value="all">
							{locale === "zh" ? "全部模块" : "All modules"}
						</NativeSelectOption>
						{courseModules.map((module) => (
							<NativeSelectOption key={module.id} value={module.id}>
								{module[locale]}
							</NativeSelectOption>
						))}
					</NativeSelect>
				</Field>
				<Field className="catalog-search-field">
					<FieldLabel htmlFor={id}>
						{locale === "zh" ? "查找课程" : "Find a lesson"}
					</FieldLabel>
					<SearchField.Root
						className="catalog-search"
						value={query}
						onChange={setQuery}
						aria-label={locale === "zh" ? "查找课程" : "Find a lesson"}
					>
						<SearchField.Group>
							<SearchField.SearchIcon aria-hidden="true" />
							<SearchField.Input
								id={id}
								placeholder={
									locale === "zh"
										? "搜索概念、主题…"
										: "Search concepts, topics…"
								}
							/>
							<SearchField.ClearButton
								aria-label={locale === "zh" ? "清除搜索" : "Clear search"}
							/>
						</SearchField.Group>
					</SearchField.Root>
				</Field>
			</div>
			{query || moduleId !== "all" ? (
				<div className="catalog-filter-summary">
					<span>{locale === "zh" ? "已筛选课程" : "Filtered curriculum"}</span>
					<Button
						variant="ghost"
						size="sm"
						onClick={() => {
							setQuery("");
							setModuleId("all");
						}}
					>
						{locale === "zh" ? "清除筛选" : "Clear filters"}
					</Button>
				</div>
			) : null}
			{lessons.length ? (
				<div className="flex flex-col gap-8">
					<nav
						className="module-navigation"
						aria-label={locale === "zh" ? "跳至模块" : "Jump to module"}
					>
						{courseModules.map((module, index) =>
							lessons.some((lesson) => lesson.moduleId === module.id) ? (
								<HeroLink
									key={module.id}
									href={`#module-${module.id}`}
									aria-current={
										activeModule === `module-${module.id}`
											? "location"
											: undefined
									}
								>
									<span>{String(index + 1).padStart(2, "0")}</span>
									{module[locale]}
								</HeroLink>
							) : null,
						)}
					</nav>
					<LandingCurriculum {...props} groupByModule lessons={lessons} />
				</div>
			) : (
				<Empty>
					<EmptyHeader>
						<EmptyMedia>
							<BrandOwl pose="thinking" />
						</EmptyMedia>
						<EmptyTitle>
							{locale === "zh" ? "暂无匹配课程" : "No matching lessons"}
						</EmptyTitle>
						<EmptyDescription>
							{locale === "zh"
								? "尝试其他关键词，或查看完整课程。"
								: "Try another topic, or return to the full curriculum."}
						</EmptyDescription>
					</EmptyHeader>
					<EmptyContent>
						<Button
							variant="outline"
							onClick={() => {
								setQuery("");
								setModuleId("all");
							}}
						>
							{locale === "zh" ? "查看全部课程" : "Show all lessons"}
						</Button>
					</EmptyContent>
				</Empty>
			)}
		</div>
	);
}
