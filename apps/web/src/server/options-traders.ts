import { createServerFn } from "@tanstack/react-start";

/** Each options-traders page reads the store on the server, for its first HTML and for later visits. */
export const getTradersPage = createServerFn({ method: "GET" }).handler(
	async () => {
		const { loadTradersPage } = await import("./options-traders-store.server");
		return loadTradersPage();
	},
);

export const getRedditPage = createServerFn({ method: "GET" }).handler(
	async () => {
		const { loadRedditPage } = await import("./options-traders-store.server");
		return loadRedditPage();
	},
);
