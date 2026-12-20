import { useRef } from "react";

import { useAnalytics } from "@/analytics/context";
import type { Lesson, LessonMedia } from "@/content/course";
import { useI18n } from "@/i18n/provider";

type LessonVideoProps = {
	lesson: Lesson;
	media: LessonMedia;
};

export function LessonVideo(props: LessonVideoProps) {
	return (
		<LessonVideoPlayback
			key={`${props.lesson.id}:${props.lesson.contentVersion}`}
			{...props}
		/>
	);
}

function LessonVideoPlayback({ lesson, media }: LessonVideoProps) {
	const { locale, t } = useI18n();
	const { capture } = useAnalytics();
	const startedCaptured = useRef(false);

	return (
		<div className="overflow-hidden rounded-4xl bg-card shadow-md ring-1 ring-foreground/5 dark:ring-foreground/10">
			<video
				controls
				playsInline
				preload="metadata"
				poster={media.poster}
				className="aspect-video w-full bg-black object-cover"
				aria-label={
					locale === "zh" ? `${lesson.title}视频` : `${lesson.title} video`
				}
				aria-describedby="lesson-video-description"
				onPlay={(event) => {
					if (startedCaptured.current) return;
					if (
						capture("lesson_video_started", {
							lesson_id: lesson.id,
							position_seconds: Math.max(
								0,
								Math.round(event.currentTarget.currentTime),
							),
						})
					) {
						startedCaptured.current = true;
					}
				}}
				onEnded={(event) => {
					capture("lesson_video_completed", {
						lesson_id: lesson.id,
						duration_seconds: Math.max(
							0,
							Math.round(event.currentTarget.duration),
						),
					});
				}}
			>
				<source src={media.video} type="video/mp4" />
				<track
					kind="captions"
					src={media.captions}
					srcLang="en"
					label={t("language.english")}
					default
				/>
				{t("video.browserFallback")}
			</video>
			<p
				id="lesson-video-description"
				className="px-5 py-3 text-muted-foreground text-xs"
			>
				{t("video.accessibleDescription")}
			</p>
		</div>
	);
}
