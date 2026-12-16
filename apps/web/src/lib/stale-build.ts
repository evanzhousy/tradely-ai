import { useEffect } from "react";

/**
 * Each deploy replaces the site's code files. A page opened on the previous build then asks
 * for files that no longer exist, so any lesson or route it loads on demand fails until the
 * page reloads. These helpers reload once to pick up the current build.
 */
const RELOADED_AT = "tradely:stale-build-reload";
/** A second failure this soon after reloading means the file is really missing: show the error. */
const RETRY_AFTER_MS = 30_000;

/** Browsers' messages for a module, or a stylesheet Vite preloads, that failed to load. */
const FAILED_LOAD =
	/Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS/i;

/**
 * A navigation away also cancels the loads still in flight, and WebKit and Firefox report a cancelled
 * import as failed. A reload then would replace the page the visitor asked for. So a failed load
 * reloads only once the page's own entry file is gone from the server, which means a newer build
 * replaced it. (A deploy that changes any of the page's code renames the entry file too, because
 * its contents name the files it loads.)
 */
const LEAVING_FOR_MS = 60_000;
let leavingSince = Number.NEGATIVE_INFINITY;
let entryUrl: string | undefined;
let checking: Promise<void> | undefined;
if (typeof window !== "undefined") {
	// `beforeunload` comes before the cancelled loads fail, so where browsers send it, leaving is known
	// without asking the server. (iOS Safari doesn't always send it; `pagehide` comes too late.) The
	// while ends in case the page stays, as after a download link.
	window.addEventListener("beforeunload", () => {
		leavingSince = Date.now();
	});
	// A page shown again, such as one restored by Back, is no longer being left.
	window.addEventListener("pageshow", () => {
		leavingSince = Number.NEGATIVE_INFINITY;
	});
	entryUrl = findEntryUrl();
}

function findEntryUrl() {
	return (
		document.querySelector<HTMLScriptElement>(
			'script[type="module"][src*="/assets/"]',
		)?.src || undefined
	);
}

function isLeaving() {
	return Date.now() - leavingSince < LEAVING_FOR_MS;
}

function reloadedRecently() {
	try {
		const last = Number(window.sessionStorage.getItem(RELOADED_AT));
		return Date.now() - last < RETRY_AFTER_MS;
	} catch {
		// Without session storage the reload could repeat forever; leave the error in place.
		return true;
	}
}

function reload() {
	try {
		window.sessionStorage.setItem(RELOADED_AT, String(Date.now()));
	} catch {
		return;
	}
	window.location.reload();
}

/** Whether the server no longer has `url`. A failed request, as when the page is left, says no. */
async function isGone(url: string) {
	try {
		const response = await fetch(url, { method: "HEAD", cache: "no-store" });
		return response.status === 404 || response.status === 410;
	} catch {
		return false;
	}
}

export function isStaleBuildError(error: unknown) {
	return FAILED_LOAD.test(
		error instanceof Error ? error.message : String(error),
	);
}

/**
 * Reloads the page if the build it runs has been replaced, unless it is being left or already
 * reloaded for this reason moments ago.
 */
export function reloadForStaleBuild() {
	if (isLeaving() || reloadedRecently() || checking) return;
	const entry = entryUrl ?? findEntryUrl();
	if (!entry) {
		reload();
		return;
	}
	checking = isGone(entry).then((gone) => {
		checking = undefined;
		if (gone && !isLeaving() && !reloadedRecently()) reload();
	});
}

/** Vite reports every failed on-demand import, and its preloads, with this event. */
export function useReloadOnStaleBuild() {
	useEffect(() => {
		const reload = () => {
			reloadForStaleBuild();
		};
		window.addEventListener("vite:preloadError", reload);
		return () => window.removeEventListener("vite:preloadError", reload);
	}, []);
}
