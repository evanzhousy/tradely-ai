import { useRouter } from "@tanstack/react-router";
import { type ReactNode, useEffect, useRef, useState } from "react";

import type { Locale } from "@/i18n/messages";
import { useI18n } from "@/i18n/provider";
import type { Translation } from "./translation";
import { useUiText } from "./ui-text";

/** The `lang` of a text the collection filed under this language. */
export const textLanguage = (language: string) =>
	language === "other" ? undefined : language;

const LANGUAGE_NAMES: Record<Locale, Intl.DisplayNames> = {
	en: new Intl.DisplayNames(["en"], { type: "language", fallback: "none" }),
	zh: new Intl.DisplayNames(["zh-Hans"], {
		type: "language",
		fallback: "none",
	}),
};

/**
 * What a card says for a post: its translation into the reader's language first, as X does, with a
 * line that says so and a button to the original and back. A post without one is as written, and has
 * no line. `shown` is null while the original shows.
 */
export function useTranslated(post: {
	language: string;
	translation?: Translation;
}): { shown: Translation | null; lang: string | undefined; note: ReactNode } {
	const { t, locale } = useI18n();
	const { lang } = useUiText();
	const [original, setOriginal] = useState(false);
	// A page read in the other language can still hold its translations until it loads again.
	const available =
		post.translation?.locale === locale ? post.translation : null;
	const shown = original ? null : available;
	const language =
		post.language === "other"
			? undefined
			: LANGUAGE_NAMES[locale].of(post.language);
	return {
		shown,
		lang: shown ? (lang ?? "en") : textLanguage(post.language),
		note: available ? (
			<p lang={lang} className="text-muted-foreground text-xs">
				{shown ? (
					<>
						{language
							? t("optionsTraders.translatedFrom", { language })
							: t("optionsTraders.translated")}
						{" · "}
					</>
				) : null}
				<button
					type="button"
					className="trader-link font-medium"
					onClick={() => setOriginal(!original)}
				>
					{original
						? t("optionsTraders.showTranslation")
						: t("optionsTraders.showOriginal")}
				</button>
			</p>
		) : null,
	};
}

/**
 * The server sends a page only what its reader's language needs (translations, Chinese summaries), so
 * a change of language on the page loads it again.
 */
export function useReloadForLanguage() {
	const { locale } = useI18n();
	const router = useRouter();
	const loaded = useRef(locale);
	useEffect(() => {
		if (loaded.current === locale) return;
		loaded.current = locale;
		void router.invalidate();
	}, [locale, router]);
}
