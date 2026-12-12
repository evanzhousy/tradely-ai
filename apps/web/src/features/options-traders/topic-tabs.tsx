import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "@tradely/ui/components/empty";

import type { MessageKey } from "@/i18n/messages";

import { ViewSwitch } from "./controls";
import { TOPIC_FILTERS, type TopicFilter } from "./model";
import { useUiText } from "./ui-text";

const TOPIC_LABELS: Record<TopicFilter, MessageKey> = {
	all: "optionsTraders.topicAll",
	technicals: "optionsTraders.topicTechnicals",
	fundamentals: "optionsTraders.topicFundamentals",
	options_flow: "optionsTraders.topicOptionsFlow",
};

/** All four tabs always show, each with its post count, so an empty topic says so rather than vanishing. */
export function TopicTabs({
	value,
	counts,
	onChange,
}: {
	value: TopicFilter;
	counts: Record<TopicFilter, number>;
	onChange: (topic: TopicFilter) => void;
}) {
	const { t, lang } = useUiText();
	return (
		<ViewSwitch
			label={t("optionsTraders.topics")}
			lang={lang}
			value={value}
			options={TOPIC_FILTERS.map((topic) => ({
				value: topic,
				label: t(TOPIC_LABELS[topic]),
				count: counts[topic],
			}))}
			onChange={onChange}
		/>
	);
}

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
