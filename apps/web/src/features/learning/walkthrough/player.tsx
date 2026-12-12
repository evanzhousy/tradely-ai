import { Button, buttonVariants } from "@tradely/ui/components/button";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@tradely/ui/components/tabs";
import { Tooltip, TooltipContent } from "@tradely/ui/components/tooltip";
import {
	ArrowDownIcon,
	ArrowRightIcon,
	CheckIcon,
	PauseIcon,
	PlayIcon,
	RotateCcwIcon,
	StepForwardIcon,
} from "lucide-react";
import {
	type CSSProperties,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
} from "react";
import { useAnalytics } from "@/analytics/context";
import type {
	AnalyticsEventMap,
	VisualLessonPlaybackMode,
	VisualLessonSurface,
} from "@/analytics/events";
import { useVisualLessonAnalytics } from "@/analytics/visual-lesson";
import { type Copy, pick } from "@/content/world";
import type { Locale } from "@/i18n/messages";
import { TermText } from "../term-text";
import {
	initializeVisualBookmark,
	markVisualBookmarkEngaged,
	saveVisualBookmark,
} from "../visual-bookmark";
import { VisualLessonIdentity } from "../visual-lesson-identity";
import { Announce } from "./announce";
import { judge } from "./answers";
import { TaskPanel } from "./explore-task";
import { type Film, FilmStage, shotStill } from "./film";
import { playerCopy as copy } from "./player-copy";
import { PredictionFeedback, PredictPanel } from "./prediction";
import {
	TeachMotionProvider,
	useMotionFollow,
	usePrefersReducedMotion,
} from "./stage";
import type { ExploreTask, Phase, WalkthroughScene } from "./types";
import { FrameContext, copy as walkthroughCopy } from "./walkthrough";

const RATES = [1, 1.5, 2] as const;
type Rate = (typeof RATES)[number];
const rateKey = "tradely:player-rate:v1";
/** Films play at 1.5× until a learner picks another speed. */
const DEFAULT_RATE: Rate = 1.5;
const isRate = (value: number): value is Rate =>
	(RATES as readonly number[]).includes(value);
function readRate(): Rate {
	try {
		const stored = Number(localStorage.getItem(rateKey));
		return isRate(stored) ? stored : DEFAULT_RATE;
	} catch {
		return DEFAULT_RATE;
	}
}
function writeRate(rate: Rate) {
	try {
		localStorage.setItem(rateKey, String(rate));
	} catch {
		/* Storage is optional. */
	}
}

const stepKey = "tradely:player-step:v1";
function readStep() {
	try {
		return localStorage.getItem(stepKey) === "1";
	} catch {
		return false;
	}
}
function writeStep(on: boolean) {
	try {
		if (on) localStorage.setItem(stepKey, "1");
		else localStorage.removeItem(stepKey);
	} catch {
		/* Storage is optional. */
	}
}
type Mode = "watch" | "play";

/**
 * Plays a lesson's film, then opens its playground. The film runs by itself once it is on
 * screen, pauses off screen or in a hidden tab, and is scrubbed by shot. With reduced
 * motion it steps from the end of one shot to the next instead of moving between them.
 * A learner can have it stop at the end of each shot, and drive it with Space and the left
 * and right arrows while it is on screen and focus isn't on something else in the page.
 */
export function Player({
	locale,
	id,
	label,
	film,
	scenes,
}: {
	locale: Locale;
	id: string;
	label: Copy;
	film: Film;
	scenes: readonly [WalkthroughScene, ...WalkthroughScene[]];
}) {
	const t = (value: Copy) => pick(value, locale);
	const wc = walkthroughCopy;
	const lessonId = useContext(VisualLessonIdentity);
	const { capture } = useAnalytics();
	const recordVisual = useVisualLessonAnalytics(lessonId, locale);
	const reduced = usePrefersReducedMotion();
	const root = useRef<HTMLElement>(null);
	const fill = useRef<HTMLSpanElement>(null);
	const headingId = useId();
	const timeline = useRef<gsap.core.Timeline | null>(null);
	/** Film time, kept across rebuilds so a resize doesn't restart the film. */
	const time = useRef(0);
	const shotRef = useRef(0);
	const rateRef = useRef<Rate>(DEFAULT_RATE);
	const stepRef = useRef(false);
	/** Each timeline's shot stills, worked out once a shot. */
	const stills = useRef(new WeakMap<gsap.core.Timeline, Map<number, number>>());
	const [ready, setReady] = useState(0);
	/** Counts seeks, so a seek within the shot on screen starts the film again too. */
	const [seeks, setSeeks] = useState(0);
	const [shot, setShot] = useState(0);
	const [playing, setPlaying] = useState(true);
	const [ended, setEnded] = useState(false);
	const [visible, setVisible] = useState(false);
	const [hidden, setHidden] = useState(false);
	const [rate, setRate] = useState<Rate>(DEFAULT_RATE);
	const [step, setStep] = useState(false);
	/** Stopped on a shot's last frame by `step`: playing on goes to the next shot. */
	const [held, setHeld] = useState(false);
	const [mode, setMode] = useState<Mode>("watch");
	const [playScene, setPlayScene] = useState(0);
	const [explore, setExplore] = useState<unknown>(null);
	const [solved, setSolved] = useState<ReadonlySet<string>>(new Set());
	/** Each scene's committed prediction: a choice id or "entry:<number>". */
	const [predictions, setPredictions] = useState<Record<string, string>>({});
	/** Scenes the learner has moved on to explore, after the verdict or by skipping the question. */
	const [exploring, setExploring] = useState<ReadonlySet<string>>(new Set());
	// The playground's marker and its readout keep one pace (stage.tsx).
	const motionFollow = useMotionFollow();
	const focusNext = useRef<"heading" | "play" | "feedback" | null>(null);
	const shots = film.shots;
	const last = shots.length - 1;
	/** Scenes the learner can drive. */
	const playable = useMemo(
		() => scenes.flatMap((item, index) => (item.explore ? [index] : [])),
		[scenes],
	);
	const active = mode === "watch" && playing && visible && !hidden && !ended;
	/**
	 * Where a playground scene is: asking its prediction, showing the verdict on the step that
	 * answers it, or open to explore.
	 */
	const stepOf = (item: WalkthroughScene): "predict" | "reveal" | "explore" =>
		!item.predict || exploring.has(item.id)
			? "explore"
			: Object.hasOwn(predictions, item.id)
				? "reveal"
				: "predict";

	useEffect(() => {
		const stored = readRate();
		rateRef.current = stored;
		setRate(stored);
		const stepping = readStep();
		stepRef.current = stepping;
		setStep(stepping);
		if (lessonId) initializeVisualBookmark(lessonId, shots[0].id);
	}, [lessonId, shots]);

	const record = useCallback(
		(
			event:
				| "visual_lesson_scene_started"
				| "visual_lesson_scene_completed"
				| "visual_lesson_explored",
			sceneId: string,
			how?: VisualLessonPlaybackMode,
			surface: VisualLessonSurface = "film",
		) => {
			if (lessonId && event === "visual_lesson_scene_started")
				markVisualBookmarkEngaged(lessonId, sceneId);
			return recordVisual(event, sceneId, surface, how);
		},
		[lessonId, recordVisual],
	);

	/**
	 * Film pacing, for finding the shots learners can't follow: a pause, a replay and a speed
	 * change. A pause counts once a shot and a replay once a pair of shots, for the visit.
	 */
	const paced = useRef(new Set<string>());
	const pace = useCallback(
		<
			Event extends
				| "visual_lesson_film_paused"
				| "visual_lesson_scene_replayed"
				| "visual_lesson_rate_changed",
		>(
			event: Event,
			properties: AnalyticsEventMap[Event],
			once?: string,
		) => {
			if (once && paced.current.has(once)) return;
			if (capture(event, properties) && once) paced.current.add(once);
		},
		[capture],
	);

	/** The start and end of a shot on the timeline. */
	const bounds = useCallback(
		(tl: gsap.core.Timeline, index: number) => {
			const at = (i: number) => tl.labels[shots[i].id] ?? 0;
			return {
				start: at(index),
				end: index < last ? at(index + 1) : tl.duration(),
			};
		},
		[last, shots],
	);

	/** The frame a shot stands on when the film stops there, and with reduced motion. */
	const stillOf = useCallback(
		(tl: gsap.core.Timeline, index: number) => {
			let known = stills.current.get(tl);
			if (!known) {
				known = new Map();
				stills.current.set(tl, known);
			}
			const found = known.get(index);
			if (found !== undefined) return found;
			const { start, end } = bounds(tl, index);
			const svg = root.current?.querySelector<SVGSVGElement>(".wt-film-svg");
			const still = svg ? shotStill(tl, svg, start, end) : end - 0.01;
			known.set(index, still);
			return still;
		},
		[bounds],
	);

	const paint = useCallback(
		(tl: gsap.core.Timeline, now: number) => {
			let index = 0;
			for (let i = 0; i <= last; i++)
				if (now >= (tl.labels[shots[i].id] ?? 0) - 0.001) index = i;
			if (index !== shotRef.current) {
				shotRef.current = index;
				setShot(index);
				record("visual_lesson_scene_started", shots[index].id, "autoplay");
			}
			const { start, end } = bounds(tl, index);
			const done = end > start ? (now - start) / (end - start) : 1;
			if (fill.current)
				fill.current.style.transform = `scaleX(${Math.max(0, Math.min(1, done))})`;
		},
		[bounds, last, record, shots],
	);

	const onTimeline = useCallback(
		(tl: gsap.core.Timeline | null) => {
			timeline.current = tl;
			if (!tl) return;
			tl.timeScale(rateRef.current);
			tl.seek(Math.min(time.current, tl.duration()), false);
			tl.eventCallback("onUpdate", () => {
				// Stopping at the end of a shot is the learner's setting, not a pause they made,
				// so it stays out of the pacing events.
				if (stepRef.current && shotRef.current < last) {
					const still = stillOf(tl, shotRef.current);
					// GSAP rounds its time, so a seek to the still can land a hair short of it.
					if (tl.time() >= still - 0.001) {
						tl.pause();
						tl.seek(still, true);
						setHeld(true);
						setPlaying(false);
						time.current = still;
						paint(tl, still);
						if (fill.current) fill.current.style.transform = "scaleX(1)";
						return;
					}
				}
				time.current = tl.time();
				paint(tl, tl.time());
			});
			tl.eventCallback("onComplete", () => {
				record("visual_lesson_scene_completed", shots[last].id, "autoplay");
				setEnded(true);
				setPlaying(false);
			});
			paint(tl, tl.time());
			if (import.meta.env.DEV)
				(window as Window & { __tradelyFilm?: unknown }).__tradelyFilm = tl;
			setReady((value) => value + 1);
		},
		[last, paint, record, shots, stillOf],
	);

	// The film runs while most of it is on screen and the page is visible.
	useEffect(() => {
		const element = root.current?.querySelector(".wt-film");
		if (!element) return;
		const observer = new IntersectionObserver(
			([entry]) => {
				const viewport = entry.rootBounds?.height || window.innerHeight;
				const amount = entry.isIntersecting
					? Math.max(
							entry.intersectionRatio,
							entry.intersectionRect.height / viewport,
						)
					: 0;
				setVisible(amount >= 0.6);
			},
			{ threshold: Array.from({ length: 21 }, (_, i) => i / 20) },
		);
		observer.observe(element);
		return () => observer.disconnect();
	}, []);
	useEffect(() => {
		const update = () => setHidden(document.hidden);
		update();
		document.addEventListener("visibilitychange", update);
		return () => document.removeEventListener("visibilitychange", update);
	}, []);

	const seekShot = useCallback(
		(index: number, how: VisualLessonPlaybackMode) => {
			const tl = timeline.current;
			const next = Math.max(0, Math.min(last, index));
			// Taken back, to an earlier shot or the start of this one: the film went too fast.
			if (
				how === "manual" &&
				lessonId &&
				tl &&
				bounds(tl, next).start < time.current - 0.25
			) {
				const from = shots[shotRef.current].id;
				pace(
					"visual_lesson_scene_replayed",
					{
						lesson_id: lessonId,
						scene_id: shots[next].id,
						locale,
						surface: "film",
						from_scene_id: from,
					},
					`${from}>${shots[next].id}`,
				);
			}
			shotRef.current = next;
			setShot(next);
			setEnded(false);
			setHeld(false);
			setSeeks((count) => count + 1);
			record("visual_lesson_scene_started", shots[next].id, how);
			if (!tl) return;
			const { start } = bounds(tl, next);
			tl.pause();
			tl.seek(start, false);
			time.current = start;
			paint(tl, start);
		},
		[bounds, last, lessonId, locale, pace, paint, record, shots],
	);

	// Playing: the timeline runs. Reduced motion: each shot shows its last frame for as
	// long as the shot would have taken, then the next.
	// biome-ignore lint/correctness/useExhaustiveDependencies: `seeks` plays the film again after a seek within the shot on screen, which pauses it and changes nothing else here.
	useEffect(() => {
		const tl = timeline.current;
		if (!ready || !tl) return;
		if (!active) {
			tl.pause();
			return;
		}
		record(
			"visual_lesson_scene_started",
			shots[shotRef.current].id,
			"autoplay",
		);
		if (!reduced) {
			tl.play();
			return () => {
				tl.pause();
			};
		}
		const { start, end } = bounds(tl, shot);
		tl.pause();
		tl.seek(stillOf(tl, shot), false);
		time.current = tl.time();
		if (fill.current) fill.current.style.transform = "scaleX(1)";
		const timer = window.setTimeout(
			() => {
				if (shot < last && stepRef.current) {
					setHeld(true);
					setPlaying(false);
				} else if (shot < last) seekShot(shot + 1, "autoplay");
				else {
					record("visual_lesson_scene_completed", shots[last].id, "autoplay");
					setEnded(true);
					setPlaying(false);
				}
			},
			((end - start) * 1000) / rate,
		);
		return () => window.clearTimeout(timer);
	}, [
		active,
		bounds,
		last,
		rate,
		record,
		reduced,
		seekShot,
		seeks,
		shot,
		shots,
		stillOf,
		ready,
	]);

	useEffect(() => {
		rateRef.current = rate;
		timeline.current?.timeScale(rate);
	}, [rate]);

	useEffect(() => {
		const target = focusNext.current;
		const element = root.current;
		if (!target || !element) return;
		focusNext.current = null;
		const wanted =
			target === "play"
				? element.querySelector<HTMLElement>('[data-nav="play"]')
				: target === "feedback"
					? element.querySelector<HTMLElement>("[data-focus=feedback]")
					: element.querySelector<HTMLElement>(`[id="${headingId}"]`);
		wanted?.focus({ preventScroll: true });
		// The verdict can open out of view: on a phone it drops below the stage, and beside the
		// stage it sits under the results. "nearest" scrolls only as far as it takes to show it,
		// and not at all when it already shows. With reduced motion "auto" jumps (globals.css sets
		// scroll-behavior: auto); "instant" would throw in a browser that doesn't know it.
		if (target === "feedback")
			wanted?.scrollIntoView({
				block: "nearest",
				behavior: reduced ? "auto" : "smooth",
			});
	});

	const replay = () => {
		setMode("watch");
		focusNext.current = "play";
		seekShot(0, "manual");
		setPlaying(true);
	};

	const togglePlay = () => {
		if (ended) replay();
		else if (held) {
			seekShot(shotRef.current + 1, "manual");
			setPlaying(true);
		} else {
			if (playing && lessonId)
				pace(
					"visual_lesson_film_paused",
					{
						lesson_id: lessonId,
						scene_id: shots[shot].id,
						locale,
						surface: "film",
						rate,
					},
					shots[shot].id,
				);
			setPlaying((value) => !value);
		}
	};

	/** Back: to the start of this shot, or from its first moment to the shot before. */
	const stepBack = () => {
		const tl = timeline.current;
		if (!tl) return;
		const current = shotRef.current;
		// With reduced motion a shot is one still, so there is no start of it to go back to.
		const restart = !reduced && time.current - bounds(tl, current).start > 1;
		seekShot(restart ? current : current - 1, "manual");
		setPlaying(true);
	};

	const stepForward = () => {
		if (shotRef.current >= last) return;
		seekShot(shotRef.current + 1, "manual");
		setPlaying(true);
	};

	const onKey = (event: KeyboardEvent) => {
		if (mode !== "watch" || !visible || event.repeat) return;
		if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
			return;
		const space = event.key === " ";
		if (!space && event.key !== "ArrowLeft" && event.key !== "ArrowRight")
			return;
		// Focus on anything else in the page keeps that thing's own keys, as do the player's
		// tabs, and Space on a control presses that control.
		const target = event.target;
		if (!(target instanceof Element)) return;
		if (target !== document.body && !root.current?.contains(target)) return;
		if (target.closest('input, textarea, select, [role="tab"]')) return;
		if (space && target.closest("button, a")) return;
		event.preventDefault();
		if (space) togglePlay();
		else if (event.key === "ArrowLeft") stepBack();
		else stepForward();
	};
	const latestKey = useRef(onKey);
	useEffect(() => {
		latestKey.current = onKey;
	});
	useEffect(() => {
		const listen = (event: KeyboardEvent) => latestKey.current(event);
		document.addEventListener("keydown", listen);
		return () => document.removeEventListener("keydown", listen);
	}, []);

	const openPlayground = (index?: number) => {
		const target =
			index !== undefined && scenes[index]?.explore ? index : playable[0];
		if (target === undefined) return;
		const chosen = scenes[target];
		if (!chosen.explore) return;
		setPlaying(false);
		setPlayScene(target);
		motionFollow.reset();
		setExplore(
			chosen.explore.start(chosen.beats[chosen.beats.length - 1].state),
		);
		setMode("play");
		record("visual_lesson_scene_started", chosen.id, "manual", "playground");
		if (stepOf(chosen) === "explore")
			record("visual_lesson_explored", chosen.id, undefined, "playground");
		if (lessonId) saveVisualBookmark(lessonId, chosen.id);
		focusNext.current = "heading";
	};

	/** The learner commits a prediction: the scene shows the step that answers it, with the verdict. */
	const predict = (answer: string) => {
		const chosen = scenes[playScene];
		if (!chosen.predict) return;
		setPredictions((all) => ({ ...all, [chosen.id]: answer }));
		if (lessonId)
			capture("visual_lesson_predicted", {
				lesson_id: lessonId,
				scene_id: chosen.id,
				locale,
				surface: "playground",
				kind: answer.startsWith("entry:") ? "entry" : "choice",
				correct: judge(chosen.predict, answer).correct,
			});
		focusNext.current = "feedback";
	};

	/** From the question (skipped) or the verdict, on to the scene's task. */
	const startExplore = () => {
		const chosen = scenes[playScene];
		if (!chosen.explore) return;
		motionFollow.reset();
		setExplore(
			chosen.explore.start(chosen.beats[chosen.beats.length - 1].state),
		);
		setExploring((all) => new Set(all).add(chosen.id));
		record("visual_lesson_explored", chosen.id, undefined, "playground");
		focusNext.current = "heading";
	};

	const cycleRate = () => {
		const next = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
		if (lessonId)
			pace("visual_lesson_rate_changed", {
				lesson_id: lessonId,
				scene_id: shots[shotRef.current].id,
				locale,
				surface: "film",
				from_rate: rate,
				to_rate: next,
			});
		setRate(next);
		writeRate(next);
	};

	const toggleStep = () => {
		const next = !step;
		stepRef.current = next;
		setStep(next);
		writeStep(next);
	};

	const onSolved = useCallback(
		(attempts: number) => {
			const chosen = scenes[playScene];
			setSolved((all) => new Set(all).add(chosen.id));
			const task = chosen.explore?.task;
			if (!task || !lessonId) return;
			capture("visual_lesson_task_completed", {
				lesson_id: lessonId,
				scene_id: chosen.id,
				locale,
				surface: "playground",
				kind: task.kind,
				attempts,
			});
		},
		[capture, lessonId, locale, playScene, scenes],
	);

	const checkYourself = (
		<a
			href="#check-yourself"
			className={buttonVariants({ size: "sm", variant: "outline" })}
		>
			{t(wc.checkYourself)}
			<ArrowDownIcon data-icon="inline-end" aria-hidden="true" />
		</a>
	);

	let body: ReactNode;
	if (mode === "play") {
		const chosen = scenes[playScene];
		const lastBeat = chosen.beats[chosen.beats.length - 1];
		const tasks = playable.filter((index) => scenes[index].explore?.task);
		const allDone =
			tasks.length > 0 && tasks.every((index) => solved.has(scenes[index].id));
		const View = chosen.View;
		const step = stepOf(chosen);
		const asking = step === "predict";
		const phase: Phase = asking
			? "predict"
			: step === "reveal"
				? "watch"
				: "explore";
		const answer = predictions[chosen.id];
		/** The step that answers the prediction, which the verdict shows the scene at. */
		const revealBeat = Math.min(
			chosen.predict?.revealAt ?? 1,
			chosen.beats.length - 1,
		);
		const shown =
			step === "predict"
				? chosen.beats[0]
				: step === "reveal"
					? chosen.beats[revealBeat]
					: lastBeat;
		const captionText =
			step === "predict" && chosen.predict
				? chosen.predict.prompt
				: step === "reveal"
					? shown.caption
					: chosen.explore?.prompt;
		const playTask = chosen.explore?.task as ExploreTask<unknown> | undefined;
		// A reach task just solved sends one ring out from the drag handle (axis-drag.tsx).
		const reachSolved =
			playTask?.kind === "reach" &&
			explore !== null &&
			playTask.reached(explore) &&
			solved.has(chosen.id);
		body = (
			<Tabs
				className="gap-[inherit]"
				value={String(playScene)}
				onValueChange={(value) => {
					const index = Number(value);
					if (index !== playScene) openPlayground(index);
				}}
			>
				<TabsList
					className="contract-scene-tabs"
					style={{ "--scene-columns": playable.length } as CSSProperties}
					aria-label={t(copy.challenges)}
				>
					{playable.map((index, n) => (
						<TabsTrigger key={scenes[index].id} value={String(index)}>
							<span aria-hidden="true">
								{solved.has(scenes[index].id) ? (
									<CheckIcon className="inline size-3.5" />
								) : (
									String(n + 1).padStart(2, "0")
								)}
							</span>
							{t(scenes[index].label)}
						</TabsTrigger>
					))}
				</TabsList>
				<TabsContent
					key={chosen.id}
					value={String(playScene)}
					className="flex min-w-0 flex-col gap-[inherit] text-[length:inherit]"
				>
					<div className="wt-head">
						<h2 id={headingId} className="wt-title" tabIndex={-1}>
							{t(chosen.title)}
						</h2>
						<div className="wt-caption-stack">
							{/* A question stays plain text: a term's meaning could hint at its answer. */}
							<p className="wt-caption">
								{captionText === undefined ? null : asking ? (
									t(captionText)
								) : (
									<TermText text={t(captionText)} locale={locale} />
								)}
							</p>
							<Announce
								text={captionText === undefined ? "" : t(captionText)}
							/>
							{playable
								.flatMap((index) => {
									const item = scenes[index];
									const reveal = item.predict
										? item.beats[
												Math.min(
													item.predict.revealAt ?? 1,
													item.beats.length - 1,
												)
											].caption
										: undefined;
									return [
										[`${item.id}-predict`, item.predict?.prompt],
										[`${item.id}-reveal`, reveal],
										[`${item.id}-explore`, item.explore?.prompt],
									];
								})
								.filter((pair): pair is [string, Copy] => Boolean(pair[1]))
								.map(([key, prompt]) => (
									<p
										key={key}
										className="wt-caption wt-caption-reserve"
										aria-hidden="true"
									>
										{t(prompt)}
									</p>
								))}
						</div>
					</div>
					<TeachMotionProvider
						following={motionFollow.following}
						solvedReach={reachSolved}
						setPointerDragging={motionFollow.setPointerDragging}
					>
						<FrameContext
							value={{
								locale,
								phase,
								panel:
									asking && chosen.predict ? (
										<PredictPanel
											key={chosen.id}
											prediction={chosen.predict}
											seed={chosen.id}
											locale={locale}
											skip={copy.skipPrediction}
											onChoose={predict}
											onSkip={startExplore}
										/>
									) : step === "reveal" &&
										chosen.predict &&
										answer !== undefined ? (
										<>
											<PredictionFeedback
												prediction={chosen.predict}
												answer={answer}
												locale={locale}
											/>
											<div className="wt-panel-actions">
												<Button size="sm" onClick={startExplore}>
													{t(copy.openPlayground)}
													<ArrowRightIcon
														data-icon="inline-end"
														aria-hidden="true"
													/>
												</Button>
											</div>
										</>
									) : allDone ? (
										<div className="wt-panel wt-done" data-kind="right">
											<p className="wt-panel-title flex items-center gap-1.5">
												<CheckIcon className="size-4" aria-hidden="true" />
												{t(copy.allDone)}
											</p>
											<p className="wt-panel-note">{t(copy.allDoneNote)}</p>
											<div className="wt-panel-actions">{checkYourself}</div>
										</div>
									) : null,
								task:
									step === "explore" && chosen.explore?.task ? (
										<TaskPanel
											key={chosen.id}
											task={chosen.explore.task as ExploreTask<unknown>}
											explore={explore}
											locale={locale}
											seed={chosen.id}
											solved={solved.has(chosen.id)}
											onSolved={onSolved}
										/>
									) : null,
							}}
						>
							<View
								locale={locale}
								phase={phase}
								beat={chosen.beats.indexOf(shown)}
								state={shown.state}
								explore={step === "explore" ? explore : null}
								setExplore={(next: unknown) => {
									recordVisual(
										"visual_lesson_interacted",
										chosen.id,
										"playground",
									);
									motionFollow.noteChange();
									setExplore(next);
								}}
							/>
						</FrameContext>
					</TeachMotionProvider>
				</TabsContent>
			</Tabs>
		);
	} else {
		const tl = timeline.current;
		const playLabel = ended
			? t(copy.replay)
			: playing
				? t(wc.pause)
				: held
					? t(copy.nextShot)
					: t(copy.play);
		const durations = shots.map((_, i) => {
			if (!tl) return 1;
			const { start, end } = bounds(tl, i);
			return Math.max(0.5, end - start);
		});
		body = (
			<>
				<h2 id={headingId} className="sr-only" tabIndex={-1}>
					{t(label)}
				</h2>
				<FilmStage film={film} locale={locale} onTimeline={onTimeline} />
				<fieldset className="wt-nav wt-player-nav">
					<legend className="sr-only">
						{`${t(wc.controls)}. ${t(copy.keys)}`}
					</legend>
					<Tooltip>
						<Button
							size="sm"
							variant="ghost"
							data-nav="play"
							aria-label={playLabel}
							aria-pressed={!ended && playing}
							onClick={togglePlay}
						>
							{ended ? (
								<RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
							) : playing ? (
								<PauseIcon data-icon="inline-start" aria-hidden="true" />
							) : held ? (
								<StepForwardIcon data-icon="inline-start" aria-hidden="true" />
							) : (
								<PlayIcon data-icon="inline-start" aria-hidden="true" />
							)}
							<span className="wt-nav-text">{playLabel}</span>
						</Button>
						<TooltipContent>{t(copy.spaceKey)}</TooltipContent>
					</Tooltip>
					<ol className="wt-timeline" aria-label={t(copy.timeline)}>
						{shots.map((item, k) => (
							<li
								key={item.id}
								className="wt-frame"
								style={{ "--frames": durations[k] } as CSSProperties}
							>
								<button
									type="button"
									className="wt-segment"
									data-state={
										ended || k < shot ? "done" : k === shot ? "current" : "todo"
									}
									aria-current={k === shot ? "step" : undefined}
									aria-label={`${t(copy.shot)} ${k + 1}: ${t(item.label)}`}
									// A click leaves focus where it was, so Space still plays and pauses after it.
									onMouseDown={(event) => event.preventDefault()}
									onClick={() => {
										seekShot(k, "manual");
										setPlaying(true);
									}}
								>
									{k === shot && !ended ? (
										<span ref={fill} className="wt-segment-fill" />
									) : null}
								</button>
							</li>
						))}
					</ol>
					<span className="wt-step-label">
						{`${shot + 1}/${shots.length} · ${t(shots[shot].label)}`}
					</span>
					<Tooltip>
						<Button
							size="icon-sm"
							variant="ghost"
							className="wt-step-toggle"
							aria-label={t(copy.stepMode)}
							aria-pressed={step}
							onClick={toggleStep}
						>
							<StepForwardIcon aria-hidden="true" />
						</Button>
						<TooltipContent>
							<p>{t(copy.stepMode)}</p>
							<p className="text-muted-foreground">{t(copy.arrowKeys)}</p>
						</TooltipContent>
					</Tooltip>
					<Button
						size="sm"
						variant="ghost"
						className="wt-rate"
						aria-label={`${t(copy.speed)}: ${rate}×`}
						onClick={cycleRate}
					>
						{`${rate}×`}
					</Button>
				</fieldset>
				{ended ? (
					<div className="wt-panel wt-ended" data-kind="ended">
						<p className="wt-panel-title">{t(copy.ended)}</p>
						{playable.length ? (
							<p className="wt-panel-note">{t(copy.endedNote)}</p>
						) : null}
						<div className="wt-panel-actions">
							{playable.length ? (
								<Button size="sm" onClick={() => openPlayground()}>
									{t(copy.openPlayground)}
									<ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
								</Button>
							) : (
								checkYourself
							)}
							<Button size="sm" variant="outline" onClick={replay}>
								<RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
								{t(copy.replay)}
							</Button>
						</div>
					</div>
				) : null}
			</>
		);
	}

	return (
		<section
			ref={root}
			className="walkthrough concept-lab visual-classroom wt-player"
			aria-labelledby={headingId}
			data-walkthrough={id}
			data-walkthrough-ready="true"
			data-player-mode={mode}
			data-scene-id={mode === "play" ? scenes[playScene].id : shots[shot].id}
			data-phase={
				mode === "play"
					? { predict: "predict", reveal: "watch", explore: "explore" }[
							stepOf(scenes[playScene])
						]
					: "watch"
			}
			data-play-step={mode === "play" ? stepOf(scenes[playScene]) : undefined}
			data-shot={shot}
			data-playing={active || undefined}
			data-ended={ended || undefined}
			data-held={held || undefined}
		>
			<Tabs
				className="gap-[inherit]"
				value={mode}
				onValueChange={(value) => {
					if (value === mode) return;
					if (value === "play") openPlayground();
					else {
						setMode("watch");
						if (!ended && !held) setPlaying(true);
						focusNext.current = "heading";
					}
				}}
			>
				{playable.length ? (
					<TabsList className="wt-modes" aria-label={t(copy.modes)}>
						<TabsTrigger value="watch">
							<PlayIcon className="size-3.5" aria-hidden="true" />
							{t(copy.watch)}
						</TabsTrigger>
						<TabsTrigger value="play">{t(copy.playground)}</TabsTrigger>
					</TabsList>
				) : null}
				<TabsContent
					// A new panel per mode: React Aria keeps a panel's first id.
					key={mode}
					value={mode}
					className="flex min-w-0 flex-col gap-[inherit] text-[length:inherit]"
				>
					{body}
				</TabsContent>
			</Tabs>
			<p className="sr-only">{t(label)}</p>
		</section>
	);
}
