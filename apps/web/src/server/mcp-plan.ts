import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const getPlan = createServerFn({ method: "GET" })
	.validator(z.object({ recheck: z.boolean() }))
	.handler(async ({ data }) => {
		const { getPlanImpl } = await import("./mcp-billing.server");
		return getPlanImpl(data.recheck);
	});

export const beginProCheckout = createServerFn({ method: "POST" })
	.validator(z.object({ interval: z.enum(["month", "year"]) }))
	.handler(async ({ data }) => {
		const { beginProCheckoutImpl } = await import("./mcp-billing.server");
		return beginProCheckoutImpl(data.interval);
	});
