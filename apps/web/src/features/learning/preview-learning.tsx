import { useCallback, useEffect, useRef, useState } from "react";
import { useAnalytics } from "@/analytics/context";
import { PracticeCard } from "@/components/practice-card";
import {
	type LearningAction,
	type LearningFailure,
	type LearningView,
	practiceCaseCount,
} from "@/domain/learning/types";
import { useI18n } from "@/i18n/provider";
import { previewLearning } from "@/server/learning";
import { LearningScreen } from "./learning-screen";

const seenKey = (lessonId: string) => `tradely:case-seen:v1:${lessonId}`;

/** Practice cases (by variant) whose independent answers this tab has already shown. */
function readSeen(lessonId: string): Set<number> {
	try {
		const stored = JSON.parse(
			sessionStorage.getItem(seenKey(lessonId)) ?? "[]",
		);
		return new Set(
			Array.isArray(stored)
				? stored.filter((item): item is number => Number.isInteger(item))
				: [],
		);
	} catch {
		return new Set();
	}
}

function writeSeen(lessonId: string, seen: ReadonlySet<number>) {
	try {
		sessionStorage.setItem(seenKey(lessonId), JSON.stringify([...seen]));
	} catch {
		/* Storage is optional: the flag then lasts only while the page is open. */
	}
}

/** The independent step was checked, so its debrief has shown every accepted answer. */
function sawIndependent(view: LearningView) {
	const index = view.stepKinds?.indexOf("independent") ?? -1;
	return (
		index >= 0 &&
		(view.stepIndex > index ||
			(view.stepIndex === index && view.phase !== "answer"))
	);
}

export function PreviewLearning({
	lessonId,
	mode,
	startNow = false,
}: {
	lessonId: string;
	mode?: "practice" | "check";
	/** The learner already chose to start, so skip the card's own start step. */
	startNow?: boolean;
}) {
	const { locale } = useI18n();
	const { capture, consent } = useAnalytics();
	const analyticsRun = useRef({
		started: false,
		tracked: false,
		submitted: false,
	});
	const [view, setView] = useState<LearningView | null>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<LearningFailure | null>(null);
	const actions = useRef<LearningAction[]>([]);
	const variant = useRef(0);
	/** This attempt's case was answered in an earlier one this session, so it can't demonstrate. */
	const repeat = useRef(false);
	const seen = useRef<Set<number> | null>(null);
	const pending = useRef(false);
	const failedRequest = useRef<{
		actions: LearningAction[];
		variant: number;
		restart: boolean;
	} | null>(null);
	const generation = useRef(0);
	const started = useRef(false);
	const pin = useRef<
		| { scenarioId: string; scenarioVersion: number; contentVersion: number }
		| undefined
	>(undefined);

	useEffect(
		() => () => {
			generation.current++;
			pending.current = false;
			started.current = false;
		},
		[],
	);
	const run = useCallback(
		async (
			next: LearningAction[],
			nextVariant = variant.current,
			restart = false,
		) => {
			if (pending.current) return;
			seen.current ??= readSeen(lessonId);
			const seenVariants = seen.current;
			// A fresh attempt is a repeat when this tab already showed its case's answers.
			const nextRepeat =
				next.length === 0 ? seenVariants.has(nextVariant) : repeat.current;
			failedRequest.current = { actions: next, variant: nextVariant, restart };
			const consentAtAction = consent === "granted";
			pending.current = true;
			const current = generation.current;
			setBusy(true);
			setError(null);
			try {
				const response = await previewLearning({
					data: {
						lessonId,
						variant: nextVariant,
						actions: next,
						...(restart ? {} : { pin: pin.current }),
						...(nextRepeat ? { repeat: true as const } : {}),
					},
				});
				if (current !== generation.current) return;
				if (response.ok) {
					failedRequest.current = null;
					if (restart)
						analyticsRun.current = {
							started: false,
							tracked: false,
							submitted: false,
						};
					const properties = {
						lesson_id: lessonId,
						scenario_id: response.view.scenarioId,
						scenario_version: response.view.scenarioVersion,
					};
					if (!analyticsRun.current.started) {
						analyticsRun.current.started = true;
						if (consentAtAction)
							analyticsRun.current.tracked = capture(
								"preview_exercise_started",
								properties,
							);
					}
					if (response.view.result && !analyticsRun.current.submitted) {
						analyticsRun.current.submitted = true;
						if (consentAtAction && analyticsRun.current.tracked)
							capture("preview_exercise_submitted", {
								...properties,
								result: response.view.result.status,
							});
					}
					if (response.view.contentVersion)
						pin.current = {
							scenarioId: response.view.scenarioId,
							scenarioVersion: response.view.scenarioVersion,
							contentVersion: response.view.contentVersion,
						};
					actions.current = next;
					variant.current = nextVariant;
					repeat.current = nextRepeat;
					if (sawIndependent(response.view)) {
						const all = seenVariants;
						if (!all.has(nextVariant)) {
							all.add(nextVariant);
							writeSeen(lessonId, all);
						}
					}
					setView(response.view);
				} else setError(response.reason);
			} catch {
				if (current === generation.current) setError("unavailable");
			} finally {
				if (current === generation.current) {
					pending.current = false;
					setBusy(false);
				}
			}
		},
		[capture, consent, lessonId],
	);
	useEffect(() => {
		if (started.current) return;
		started.current = true;
		if (startNow) void run([], 0, false);
	}, [run, startNow]);
	return (
		<>
			<LearningScreen
				lessonId={lessonId}
				locale={locale}
				view={view}
				busy={busy}
				error={error}
				mode={mode}
				onOpen={(restart) => {
					if (pending.current) return;
					void run(
						restart ? [] : actions.current,
						restart
							? (variant.current + 1) % practiceCaseCount
							: variant.current,
						restart,
					);
				}}
				onAction={(action) => void run([...actions.current, action])}
				onRecover={() => {
					if (error === "retired") {
						void run([], 0, true);
						return;
					}
					const retry = failedRequest.current;
					void run(
						retry?.actions ?? actions.current,
						retry?.variant ?? variant.current,
						retry?.restart ?? false,
					);
				}}
			/>
			{view?.result ? <PracticeCard lessonId={lessonId} /> : null}
		</>
	);
}
