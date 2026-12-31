import { type RefObject, useEffect, useRef } from "react";

/** How far below the screen a feed's end may be when its next posts load. */
const AHEAD = "800px";

/**
 * Loads a feed's next posts as the reader nears its end. The ref goes on the element after the last
 * post. While `active`, `onNear` runs whenever that element is on screen or just below it, and again
 * after each load that leaves it there, so pass an `onNear` that changes once its posts have arrived.
 * An end already above the screen loads nothing, so a jump to a section under the feed stays put.
 */
export function useNearEnd<Element extends HTMLElement>(
	active: boolean,
	onNear: () => void,
): RefObject<Element | null> {
	const end = useRef<Element>(null);
	useEffect(() => {
		const target = end.current;
		if (!active || !target || !("IntersectionObserver" in window)) return;
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((entry) => entry.isIntersecting)) onNear();
			},
			{ rootMargin: `0px 0px ${AHEAD} 0px` },
		);
		observer.observe(target);
		return () => observer.disconnect();
	}, [active, onNear]);
	return end;
}
