import type { OptionsTradersPlatform } from "@/analytics/events";

import type { TraderPlatform } from "./model";

const PLATFORM_KEYS = {
	"x.com": "x",
	"reddit.com": "reddit",
	"youtube.com": "youtube",
} as const satisfies Record<TraderPlatform, OptionsTradersPlatform>;

/** The short platform name analytics events use. */
export const analyticsPlatform = (platform: TraderPlatform) =>
	PLATFORM_KEYS[platform];

/** A platform filter value ("x.com", or "all") in that same short form. */
export const analyticsPlatformFilter = (value: string) =>
	Object.hasOwn(PLATFORM_KEYS, value)
		? PLATFORM_KEYS[value as TraderPlatform]
		: value;
