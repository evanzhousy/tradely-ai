import type { Locale } from "@/i18n/messages";

/**
 * A post in the reader's language, as a card shows it before the original. X posts are cut to the
 * card's preview, as their own text is; a Reddit post's or a video's title is always whole.
 */
export type Translation = {
	locale: Locale;
	text: string;
	/** Whether {@link text} was cut; the card then loads the rest when a reader opens it. */
	truncated: boolean;
};

/** The languages Tradely is read in, so the ones posts are translated into. */
export const TRANSLATION_LOCALES = ["en", "zh"] as const satisfies Locale[];
