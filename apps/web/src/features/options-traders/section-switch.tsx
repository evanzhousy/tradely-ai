import { AppLink } from "@/components/app-link";
import { SourceLogo } from "./brand-icons";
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
				to="/options-traders/x"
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

const SOURCES = [
	{ platform: "x.com", name: "X", to: "/options-traders/x" },
	{ platform: "reddit.com", name: "Reddit", to: "/options-traders/reddit" },
	{ platform: "youtube.com", name: "YouTube", to: "/options-traders/youtube" },
] as const;

/** Where the posts come from: one page each for X, Reddit and YouTube, under its own logo. */
export function SourceSwitch() {
	const { t, lang } = useUiText();
	return (
		<nav
			aria-label={t("optionsTraders.sources")}
			lang={lang}
			className="ot-switch source-switch"
		>
			{SOURCES.map(({ platform, name, to }) => (
				<AppLink
					key={platform}
					to={to}
					activeOptions={{ exact: true }}
					className="ot-switch-item"
				>
					<SourceLogo platform={platform} size={20} />
					{name}
				</AppLink>
			))}
		</nav>
	);
}
