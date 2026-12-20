import { getLessonById } from "@/content/course";
import { PreviewLearning } from "./preview-learning";

type LearningExerciseProps = {
	lessonId: string;
	mode?: "practice" | "check";
	/** The learner pressed start in the lesson, so the case opens straight away. */
	startNow?: boolean;
};

/** Practice is stateless: every answer is checked on the server and nothing is saved. */
export function LearningExercise({
	lessonId,
	mode,
	startNow,
}: LearningExerciseProps) {
	return getLessonById(lessonId) ? (
		<PreviewLearning
			key={lessonId}
			lessonId={lessonId}
			mode={mode}
			startNow={startNow}
		/>
	) : null;
}
