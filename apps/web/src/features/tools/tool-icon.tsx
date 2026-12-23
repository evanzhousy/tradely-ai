import { cn } from "@tradely/ui/lib/utils";
import {
	BrainCircuitIcon,
	CableIcon,
	ChartCandlestickIcon,
	HistoryIcon,
	type LucideIcon,
	NotebookPenIcon,
} from "lucide-react";
import type { ToolCategory } from "@/domain/tools";

export const CATEGORY_ICONS: Record<ToolCategory, LucideIcon> = {
	"ai-analysis": BrainCircuitIcon,
	"options-data": ChartCandlestickIcon,
	"data-api": CableIcon,
	backtesting: HistoryIcon,
	journals: NotebookPenIcon,
};

/** Marks this site already has; the rest come through its icon route. */
const OWN_ICONS: Record<string, string> = {
	tradely: "/brand/tradely-mark-128.png",
	tradingflow: "/partners/tradingflow-mark.webp",
};

const sizes = {
	32: "size-8 rounded-lg p-1",
	44: "size-11 rounded-xl p-1.5",
	72: "size-18 rounded-2xl p-2.5",
} as const;

/** Decorative: the tool's name is always beside it. White in both themes, as most icons expect. */
export function ToolIcon({
	slug,
	size = 44,
	className,
}: {
	slug: string;
	size?: keyof typeof sizes;
	className?: string;
}) {
	return (
		<img
			src={OWN_ICONS[slug] ?? `/api/tools/icon/${slug}`}
			alt=""
			width={size}
			height={size}
			loading={size === 72 ? "eager" : "lazy"}
			decoding="async"
			className={cn(
				"shrink-0 border border-border bg-white object-contain",
				sizes[size],
				className,
			)}
		/>
	);
}
