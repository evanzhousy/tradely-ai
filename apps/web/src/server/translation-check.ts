import type { Locale } from "@/i18n/messages";

/** Letters of scripts that neither language is written in: kana, Hangul, Cyrillic, Arabic and so on. */
const OTHER_SCRIPT =
	/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Arabic}\p{Script=Cyrillic}\p{Script=Hebrew}\p{Script=Thai}\p{Script=Devanagari}]/gu;
const HAN = /\p{Script=Han}/gu;
const LATIN = /\p{Script=Latin}/gu;
const LETTER = /\p{L}/gu;
/** Links, @handles, #hashtags and cashtags, which stay as written in any language. */
const KEPT = /https?:\/\/\S+|[@#$][\p{L}\p{N}_]+/gu;

/**
 * The model speaking about its task. A post that itself mentions translating is let through, and so is
 * English that says one thing "translates into" another.
 */
const ABOUT_TRANSLATING: Record<Locale, RegExp> = {
	en: /\btranslation\b|\btranslat(?:e|ing) (?:it|this|that|the post)\b|译文|翻译/iu,
	zh: /\btranslat(?:e|es|ed|ing|ion|or)\b|译文|翻译/iu,
};
const MENTIONS_TRANSLATING =
	/translat|traduc|tradu[zç]|übersetz|译|譯|訳|번역/iu;

const count = (text: string, letters: RegExp) =>
	text.match(letters)?.length ?? 0;

/** The words of three letters or more that a text spells with the Latin alphabet. */
const latinWords = (text: string) =>
	text.toLowerCase().match(/\p{Script=Latin}{3,}/gu) ?? [];

/**
 * Why an answer isn't a translation of the post into this language, or null when it can be shown.
 * The model sometimes answers a post, talks about its task or gives the post back in its own words.
 */
export function notTranslated(
	source: string,
	answer: string,
	locale: Locale,
): "comment" | "language" | null {
	// Its opening is checked by itself, so a post that mentions translating further on hides nothing there.
	for (const length of [150, Number.POSITIVE_INFINITY]) {
		if (
			ABOUT_TRANSLATING[locale].test(answer.slice(0, length)) &&
			!MENTIONS_TRANSLATING.test(source.slice(0, length))
		) {
			return "comment";
		}
	}
	const text = answer.normalize("NFKC").replace(KEPT, " ");
	const letters = count(text, LETTER);
	const han = count(text, HAN);
	const other = count(text, OTHER_SCRIPT);
	if (locale === "zh") {
		if (han === 0 || other > letters * 0.15) return "language";
	} else if (han + other > letters * 0.15) {
		return "language";
	}
	// Still in the post's own words. That says nothing about a post in another script, whose few Latin
	// words are the names and trading terms a translation keeps.
	const original = source.normalize("NFKC").replace(KEPT, " ");
	if (count(original, LATIN) < count(original, LETTER) * 0.95) return null;
	const before = new Set(latinWords(original));
	if (before.size < 12) return null;
	const after = new Set(latinWords(text));
	const kept = [...before].filter((word) => after.has(word)).length;
	return kept > before.size * (locale === "zh" ? 0.6 : 0.75)
		? "language"
		: null;
}
