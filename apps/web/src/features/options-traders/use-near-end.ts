import { type RefObject, useEffect, useRef } from "react";

/** How far below the screen a feed's end may be when its next posts load. */
const AHEAD = "800px";
/** Farther than any feed is tall, so an end the reader has scrolled past still counts as reached. */
const PASSED = "10000000px";

/** Whether the page's hash points below the feed: the reader jumped there and didn't outrun the posts. */
function jumpedPast(end: HTMLElement) {
	const target = document.getElementById(window.location.hash.slice(1));
	return (
		target !== null &&
		(end.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING) !==
			0
	);
}

/**
 * Loads a feed's next posts as the reader nears its end. The ref goes on the element after the last
 * post. While `active`, `onNear` runs whenever that element is on screen or just below it, and again
 * after each load that leaves it there, so pass an `onNear` that changes once its posts have arrived.
 * A fast scroll can land below the end before anything loads, so an end above the screen loads too,
 * unless a link brought the reader to a section under the feed: that section stays put.
 */
export function useNearEnd<Element extends HTMLElement>(
	active: boolean,
	onNear: () => void,
): RefObject<Element | null> {
	const end = useRef<Element>(null);
	useEffect(() => {
		const target = end.current;
		if (!active || !target || !("IntersectionObserver" in window)) return;
		const near = new IntersectionObserver(
			(entries) => {
				if (entries.some((entry) => entry.isIntersecting)) onNear();
			},
			{ rootMargin: `0px 0px ${AHEAD} 0px` },
		);
		// Its own observer: `near` hears nothing when the end goes from below its reach to above it.
		const passed = new IntersectionObserver(
			(entries) => {
				const entry = entries.at(-1);
				if (
					entry?.isIntersecting &&
					entry.boundingClientRect.bottom < 0 &&
					!jumpedPast(target)
				)
					onNear();
			},
			{ rootMargin: `${PASSED} 0px 0px 0px` },
		);
		near.observe(target);
		passed.observe(target);
		return () => {
			near.disconnect();
			passed.disconnect();
		};
	}, [active, onNear]);
	return end;
}
