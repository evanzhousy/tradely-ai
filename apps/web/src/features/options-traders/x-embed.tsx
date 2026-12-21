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

/** How long X gets to draw a post before the card's own text stays. */
const TIMEOUT_MS = 8000;

export function XEmbed({
	id,
	onResult,
}: {
	id: string;
	/** True once X has drawn the post; false when X can't (deleted, protected, blocked, too slow). */
	onResult: (drawn: boolean) => void;
}) {
	const target = useRef<HTMLDivElement>(null);
	const { resolvedTheme } = useTheme();
	const report = useRef(onResult);
	report.current = onResult;

	useEffect(() => {
		const element = target.current;
		if (!element) return;
		let live = true;
		const timer = setTimeout(() => live && report.current(false), TIMEOUT_MS);
		loadWidgets()
			.then((twttr) =>
				twttr.widgets.createTweet(id, element, {
					dnt: true,
					theme: resolvedTheme === "dark" ? "dark" : "light",
					align: "center",
					conversation: "none",
				}),
			)
			.then((drawn) => {
				clearTimeout(timer);
				if (live) report.current(Boolean(drawn));
			})
			.catch(() => {
				clearTimeout(timer);
				if (live) report.current(false);
			});
		return () => {
			live = false;
			clearTimeout(timer);
			element.replaceChildren();
		};
	}, [id, resolvedTheme]);

	return <div ref={target} className="x-embed" />;
}
