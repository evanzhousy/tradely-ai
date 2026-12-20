import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** A ticker page's data: what tracked options traders posted about one symbol, from the stored read. */
export const getTickerPage = createServerFn({ method: "GET" })
	.validator(z.object({ symbol: z.string().min(1).max(12) }))
	.handler(async ({ data }) => {
		const { tickerPageImpl } = await import("./tickers.server");
		return tickerPageImpl(data.symbol);
	});
