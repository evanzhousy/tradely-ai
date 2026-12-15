import { type ReactNode, type RefObject, useLayoutEffect, useRef } from "react";

/**
 * The posts as a masonry grid: CSS gives the columns (3, 2 or 1 by width) and their gap; this places
 * each card, in rank order, at the foot of the shortest column, the leftmost on a tie. Each card sits
 * in the grid's one row, in its column, pushed down by the cards above it, so the row is as tall as
 * the tallest column and nothing after the grid moves. One column is plain flow. The list's DOM order
 * stays rank order, so tab and screen-reader order are rank order too; a card added later starts from
 * the columns as they are, so the cards already shown keep their places.
 *
 * It runs three times: from a script right after the list in the server's HTML, before the first
 * paint, so the page shows its masonry from the start; on later size changes (fonts, the window)
 * until React hydrates; and from the hook below, which takes over on hydration and after every change.
 *
 * It uses nothing from outside itself: the script is this function's own source.
 */
export function placePosts(list: HTMLElement) {
	const items = list.children;
	const style = getComputedStyle(list);
	const columns = style.gridTemplateColumns.split(" ").length;
	const gap = Number.parseFloat(style.rowGap) || 0;
	if (columns < 2) {
		for (let i = 0; i < items.length; i += 1) {
			const flow = (items[i] as HTMLElement).style;
			flow.gridColumn = "";
			flow.gridRow = "";
			flow.marginTop = "";
		}
		return;
	}
	const heights: number[] = [];
	for (let i = 0; i < items.length; i += 1) {
		heights.push(items[i].getBoundingClientRect().height);
	}
	const feet: number[] = [];
	for (let c = 0; c < columns; c += 1) feet.push(0);
	for (let i = 0; i < items.length; i += 1) {
		let shortest = 0;
		// Half a pixel counts as a tie, so rounding never sends a card right.
		for (let c = 1; c < columns; c += 1) {
			if (feet[c] < feet[shortest] - 0.5) shortest = c;
		}
		const placed = (items[i] as HTMLElement).style;
		placed.gridColumn = String(shortest + 1);
		placed.gridRow = "1";
		placed.marginTop = `${feet[shortest]}px`;
		feet[shortest] += heights[i] + gap;
	}
}

/** The grid's id: the script finds its list by it. */
export const POST_GRID_ID = "post-grid";

type GridWindow = Window & { __postGridObserver?: ResizeObserver };

// Before hydration: place the cards now and again whenever one changes size. Any failure leaves the
// plain grid, and the hook places the cards on hydration.
const PLACE_SCRIPT = `(function(){try{var l=document.getElementById(${JSON.stringify(POST_GRID_ID)});if(!l||!window.ResizeObserver)return;var p=${placePosts.toString()};p(l);var o=new ResizeObserver(function(){p(l)});o.observe(l);for(var i=0;i<l.children.length;i++)o.observe(l.children[i]);window.__postGridObserver=o}catch(e){}})()`;

/** Places the cards before every paint that changes them, and whenever a card or the grid resizes. */
function usePostGrid(
	ref: RefObject<HTMLOListElement | null>,
	layoutKey: string,
) {
	// biome-ignore lint/correctness/useExhaustiveDependencies: the cards shown decide what to place.
	useLayoutEffect(() => {
		const list = ref.current;
		if (!list) return;
		const page = window as GridWindow;
		page.__postGridObserver?.disconnect();
		page.__postGridObserver = undefined;
		placePosts(list);
		const observer = new ResizeObserver(() => placePosts(list));
		observer.observe(list);
		for (const item of list.children) observer.observe(item);
		return () => observer.disconnect();
	}, [ref, layoutKey]);
}

/**
 * The ordered list of posts. `layoutKey` changes when the cards shown change (the filters, the
 * order, "Show more"), so they are placed again before the browser paints them.
 */
export function PostGrid({
	label,
	layoutKey,
	children,
}: {
	label: string;
	layoutKey: string;
	children: ReactNode;
}) {
	const ref = useRef<HTMLOListElement>(null);
	usePostGrid(ref, layoutKey);
	return (
		<>
			<ol ref={ref} id={POST_GRID_ID} aria-label={label} className="post-grid">
				{children}
			</ol>
			{/* Runs only from the server's HTML; React never runs a script it renders itself. The
			    server's and the browser's bundles print placePosts differently, and React keeps the
			    server's copy, so the difference is not a mismatch. */}
			<script
				dangerouslySetInnerHTML={{ __html: PLACE_SCRIPT }}
				suppressHydrationWarning
			/>
		</>
	);
}
