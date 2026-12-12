import { useI18n } from "@/i18n/provider";

/**
 * These pages' content is English, but their own headings and controls follow the reader's
 * language: `lang` marks a Chinese string inside the English page.
 */
export function useUiText() {
	const { t, locale } = useI18n();
	return { t, lang: locale === "zh" ? "zh-Hans" : undefined };
}
