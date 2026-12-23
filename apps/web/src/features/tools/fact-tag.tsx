import {
	CheckIcon,
	ClockIcon,
	HistoryIcon,
	type LucideIcon,
	MinusIcon,
	UserIcon,
	XIcon,
	ZapIcon,
} from "lucide-react";
import {
	TOOL_SUPPORT_LABELS,
	TOOL_TIMING,
	type ToolSupport,
	type ToolTiming,
} from "@/domain/tools";

/** `open` is for an answer Tradely could not confirm, so it never looks like a no. */
type Tone = "yes" | "live" | "late" | "plain" | "open";

function FactTag({
	tone,
	Icon,
	children,
}: {
	tone: Tone;
	Icon?: LucideIcon;
	children: string;
}) {
	return (
		<span className="fact-tag" data-tone={tone}>
			{Icon ? <Icon aria-hidden="true" size={13} /> : null}
			{children}
		</span>
	);
}

const support: Record<ToolSupport, { tone: Tone; Icon?: LucideIcon }> = {
	yes: { tone: "yes", Icon: CheckIcon },
	no: { tone: "plain", Icon: XIcon },
	unconfirmed: { tone: "open" },
};

const timing: Record<ToolTiming, { tone: Tone; Icon?: LucideIcon }> = {
	"real-time": { tone: "live", Icon: ZapIcon },
	"paid-real-time": { tone: "live", Icon: ZapIcon },
	delayed: { tone: "late", Icon: ClockIcon },
	"end-of-day": { tone: "late", Icon: ClockIcon },
	historical: { tone: "late", Icon: HistoryIcon },
	"own-trades": { tone: "plain", Icon: UserIcon },
	"not-stated": { tone: "open" },
	"no-prices": { tone: "plain", Icon: MinusIcon },
};

export const SupportTag = ({ value }: { value: ToolSupport }) => (
	<FactTag {...support[value]}>{TOOL_SUPPORT_LABELS[value]}</FactTag>
);

export const TimingTag = ({ value }: { value: ToolTiming }) => (
	<FactTag {...timing[value]}>{TOOL_TIMING[value]}</FactTag>
);
