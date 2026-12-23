import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { toolSubmissionSchema } from "@/domain/tools";

const submissionId = z.object({ id: z.uuid() });

export const getTools = createServerFn({ method: "GET" }).handler(async () => {
	const { toolListImpl } = await import("./tools.server");
	return toolListImpl();
});

export const getToolPage = createServerFn({ method: "GET" })
	.validator(z.object({ slug: z.string().min(1).max(80) }))
	.handler(async ({ data }) => {
		const { toolPageImpl } = await import("./tools.server");
		return toolPageImpl(data.slug);
	});

/** The signed-in reader's own submissions, and whether a faster review can be bought. */
export const getSubmitPage = createServerFn({ method: "GET" }).handler(
	async () => {
		const { submitPageImpl } = await import("./tools.server");
		return submitPageImpl();
	},
);

export const submitTool = createServerFn({ method: "POST" })
	.validator(toolSubmissionSchema)
	.handler(async ({ data }) => {
		const { submitToolImpl } = await import("./tools.server");
		return submitToolImpl(data);
	});

export const beginToolReviewCheckout = createServerFn({ method: "POST" })
	.validator(submissionId)
	.handler(async ({ data }) => {
		const { beginToolReviewCheckoutImpl } = await import("./tools.server");
		return beginToolReviewCheckoutImpl(data.id);
	});

export const getReviewPage = createServerFn({ method: "GET" }).handler(
	async () => {
		const { reviewPageImpl } = await import("./tools.server");
		return reviewPageImpl();
	},
);

export const decideTool = createServerFn({ method: "POST" })
	.validator(
		z.object({
			id: z.uuid(),
			decision: z.enum(["approve", "reject"]),
			listing: toolSubmissionSchema,
			note: z.string().trim().max(500),
			refundedInStripe: z.boolean(),
		}),
	)
	.handler(async ({ data }) => {
		const { decideToolImpl } = await import("./tools.server");
		return decideToolImpl(data);
	});

export const removeTool = createServerFn({ method: "POST" })
	.validator(submissionId)
	.handler(async ({ data }) => {
		const { removeToolImpl } = await import("./tools.server");
		return removeToolImpl(data.id);
	});
