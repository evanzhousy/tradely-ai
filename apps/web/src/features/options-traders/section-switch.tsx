import { AppLink } from "@/components/app-link";
import { useUiText } from "./ui-text";

/**
 * The two sibling pages of the options-traders area, as one switch at the top of each: the posts and
 * the traders the trader page lists, with how many it lists when the page knows and lists any. A
 * count of 0 is left out, as on the pages that can't read the list. The router marks
 * the current page with aria-current="page"; exact matching keeps Posts unmarked on the trader page.
 */
export function PostsTradersSwitch({ traders }: { traders?: number }) {
	const { t, lang } = useUiText();
	return (
		<nav
			aria-label={t("optionsTraders.postsAndTraders")}
			lang={lang}
			className="ot-switch"
		>
			<AppLink
				to="/options-traders"
				activeOptions={{ exact: true }}
				className="ot-switch-item"
			>
				{t("optionsTraders.postList")}
			</AppLink>
			<AppLink
				to="/options-traders/traders"
				activeOptions={{ exact: true }}
				className="ot-switch-item"
			>
				{t("optionsTraders.traderList")}
				{traders ? <span className="ot-switch-count">{traders}</span> : null}
			</AppLink>
		</nav>
	);
}
