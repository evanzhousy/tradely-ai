import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "@tradely/ui/components/empty";

import type { MessageKey } from "@/i18n/messages";

import { TOPIC_FILTERS, type TopicFilter } from "./model";
import { useUiText } from "./ui-text";

export const TOPIC_LABELS: Record<TopicFilter, MessageKey> = {
	all: "optionsTraders.topicAll",
	technicals: "optionsTraders.topicTechnicals",
	fundamentals: "optionsTraders.topicFundamentals",
	options_flow: "optionsTraders.topicOptionsFlow",
};

/** Counts per tab, from a selection that applies every other filter. */
export function topicCounts(count: (topic: TopicFilter) => number) {
	return Object.fromEntries(
		TOPIC_FILTERS.map((topic) => [topic, count(topic)]),
	) as Record<TopicFilter, number>;
}

export function TopicEmpty({
	topic,
	className,
}: {
	topic: TopicFilter;
	className?: string;
}) {
	const { t, lang } = useUiText();
	const name = t(TOPIC_LABELS[topic]);
	return (
		<Empty lang={lang} className={className}>
			<EmptyHeader>
				<EmptyTitle>
					{t("optionsTraders.topicEmptyTitle", { topic: name })}
				</EmptyTitle>
				<EmptyDescription>
					{t("optionsTraders.topicEmptyDescription", { topic: name })}
				</EmptyDescription>
			</EmptyHeader>
		</Empty>
	);
}
