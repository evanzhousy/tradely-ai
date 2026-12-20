import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
	learningActionSchema,
	practiceCaseCount,
} from "@/domain/learning/types";

const lessonId = z
	.string()
	.min(1)
	.max(100)
	.regex(/^[a-z0-9-]+$/);
/** The case a practice run is pinned to, so later checks grade the same numbers. */
const scenarioPinSchema = z
	.object({
		scenarioId: lessonId,
		scenarioVersion: z.number().int().positive(),
		contentVersion: z.number().int().positive(),
	})
	.strict();

export const previewLearningSchema = z
	.object({
		lessonId,
		variant: z
			.number()
			.int()
			.min(0)
			.max(practiceCaseCount - 1),
		actions: z.array(learningActionSchema).max(256),
		pin: scenarioPinSchema.optional(),
		/** The guest had already seen this case answered earlier in the session. */
		repeat: z.literal(true).optional(),
	})
	.strict();
export type PreviewLearningInput = z.infer<typeof previewLearningSchema>;
export const previewLearning = createServerFn({ method: "POST" })
	.validator(previewLearningSchema)
	.handler(async ({ data }) => {
		const { previewLearningImpl } = await import("./preview-learning.server");
		return previewLearningImpl(data);
	});
