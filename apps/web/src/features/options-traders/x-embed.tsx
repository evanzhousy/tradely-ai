import { useTheme } from "next-themes";
import { useEffect, useRef } from "react";

/**
 * X's own embedded post, drawn by X's widgets script in the reader's browser: X's layout with its
 * pictures and video. The script loads the first time a reader opens a post, never with the page,
 * and asks X not to personalise (dnt).
 */

type Widgets = {
	widgets: {
		createTweet: (
			id: string,
			target: HTMLElement,
			options: Record<string, string | boolean | number>,
		) => Promise<HTMLElement | undefined>;
	};
};

let script: Promise<Widgets> | undefined;
function loadWidgets(): Promise<Widgets> {
	script ??= new Promise<Widgets>((resolve, reject) => {
		const found = (window as { twttr?: Widgets }).twttr;
		if (found?.widgets) return resolve(found);
		const tag = document.createElement("script");
		tag.src = "https://platform.twitter.com/widgets.js";
		tag.async = true;
		tag.charset = "utf-8";
		tag.onload = () => {
			const twttr = (window as { twttr?: Widgets }).twttr;
			if (twttr?.widgets) resolve(twttr);
			else reject(new Error("X widgets missing"));
		};
		tag.onerror = () => reject(new Error("X widgets not loaded"));
		document.head.append(tag);
	}).catch((error) => {
		script = undefined;
		throw error;
	});
	return script;
}

/**
 * How X's drawing went: `drawn`; `slow` past {@link TIMEOUT_MS}, though it may still come; or `failed`
 * when X can't be reached or has no such post to show (deleted, protected), which it doesn't tell apart.
 */
export type EmbedResult = "drawn" | "slow" | "failed";

/** How long X gets to draw a post before it counts as slow. */
const TIMEOUT_MS = 8000;

export function XEmbed({
	id,
	onResult,
}: {
	id: string;
	onResult: (result: EmbedResult) => void;
}) {
	const target = useRef<HTMLDivElement>(null);
	const { resolvedTheme } = useTheme();
	const report = useRef(onResult);
	report.current = onResult;

	useEffect(() => {
		const element = target.current;
		if (!element) return;
		let live = true;
		// Each draw gets its own box: X can't be told to stop, and a late post must not join the next one.
		const box = document.createElement("div");
		element.append(box);
		const timer = setTimeout(() => live && report.current("slow"), TIMEOUT_MS);
		loadWidgets()
			.then((twttr) =>
				twttr.widgets.createTweet(id, box, {
					dnt: true,
					theme: resolvedTheme === "dark" ? "dark" : "light",
					align: "center",
					conversation: "none",
				}),
			)
			.then((drawn) => {
				clearTimeout(timer);
				if (live) report.current(drawn ? "drawn" : "failed");
			})
			.catch(() => {
				clearTimeout(timer);
				if (live) report.current("failed");
			});
		return () => {
			live = false;
			clearTimeout(timer);
			box.remove();
		};
	}, [id, resolvedTheme]);

	return <div ref={target} className="x-embed" />;
}
