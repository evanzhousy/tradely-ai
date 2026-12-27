import { getTickerIndex } from "@/server/tickers";

export type TickerCount = { ticker: string; posts: number };

// One list for the whole page: the tape at the top and every search box read the same one.
let index: Promise<TickerCount[]> | undefined;

/** The tickers Tradely has posts for, most posted first. Empty when they can't be read. */
export function loadTickerIndex(): Promise<TickerCount[]> {
	index ??= getTickerIndex().catch(() => {
		index = undefined;
		return [];
	});
	return index;
}
