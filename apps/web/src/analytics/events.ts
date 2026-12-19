import type { TradingFlowPractice } from "@/content/course";
import type {
	TradingFlowLab,
	TradingFlowLabId,
} from "@/content/tradingflow-labs";
import type { CoachingFailure } from "@/domain/coaching/types";
import type { LearningFailure } from "@/domain/learning/types";
import type { Locale } from "@/i18n/messages";
import { redactAnalyticsPersonProperties } from "./redaction";

type CoachingEventProperties = {
	lesson_id: string;
	scenario_id: string;
	scenario_version: number;
	locale: Locale;
	round?: "initial" | "revision";
	reason?: CoachingFailure;
};
const coachingPropertyKeys = [
	"lesson_id",
	"scenario_id",
	"scenario_version",
	"locale",
	"round",
	"reason",
] as const;

export type AnalyticsEnvironment = "production" | "preview" | "local";

export const ANALYTICS_EVENT_SCHEMA_VERSION = 2;

export type BillingActionFailureReason =
	| "sign_in_required"
	| "already_active"
	| "no_customer"
	| "not_found"
	| "unavailable";

export type BillingAction = "portal" | "course_pass_restore";

export type VisualLessonPlaybackMode = "autoplay" | "manual";
export type VisualLessonSurface = "film" | "walkthrough" | "playground";

/** The public options-traders pages: the trader directory with saved X posts, Reddit posts and YouTube videos. */
export type OptionsTradersSurface =
	| "options_traders"
	| "options_traders_reddit"
	| "options_traders_youtube";
export type OptionsTradersPlatform = "x" | "reddit" | "youtube";
export type OptionsListFilter =
	| "ticker"
	| "kind"
	| "language"
	| "topic"
	| "clear"
	| "subreddit"
	| "channel"
	| "sort";

type VisualLessonEventProperties = {
	lesson_id: string;
	scene_id: string;
	locale: Locale;
	surface: VisualLessonSurface;
};

export type AnalyticsRouteName =
	| "guides"
	| "guide"
	| "options_traders"
	| "options_traders_reddit"
	| "options_traders_youtube"
	| "options_traders_list"
	| "home"
	| "course"
	| "lesson"
	| "pricing"
	| "auth_sign_in"
	| "privacy"
	| "terms"
	| "risk_disclosure"
	| "cookies"
	| "connector"
	| "not_found";

type LabEventProperties = {
	lab_id: TradingFlowLabId;
	lesson_id: string;
	recipe_slug: TradingFlowLab["recipeSlug"];
	lab_version: number;
};
const labPropertyKeys = [
	"lab_id",
	"lesson_id",
	"recipe_slug",
	"lab_version",
] as const;

export type AnalyticsEventMap = {
	learning_read_finished: {
		operation: "lesson_page_read" | "course_progress_read";
		outcome: "ok" | "recovered" | "unavailable";
		attempt: number;
		duration_ms: number;
		failure_category?:
			| "network"
			| "offline"
			| "timeout"
			| "http"
			| "unexpected";
		http_status?: number;
	};
	tradingflow_lab_viewed: LabEventProperties;
	tradingflow_lab_sample_viewed: LabEventProperties;
	guest_signup_prompt_shown: { lesson_id: string };
	guest_signup_prompt_dismissed: { lesson_id: string };
	guest_work_save_requested: {
		lesson_id: string;
		intent: "result" | "place" | "research";
	};
	guest_work_import_succeeded: {
		lesson_id: string;
		intent: "result" | "place" | "research";
		completed: boolean;
	};
	guest_work_import_failed: {
		lesson_id: string;
		reason: import("@/domain/guest-learning").GuestImportFailure;
	};
	lesson_coach_started: CoachingEventProperties;
	lesson_coach_feedback_viewed: CoachingEventProperties;
	lesson_coach_revision_saved: CoachingEventProperties;
	lesson_coach_cycle_completed: CoachingEventProperties;
	lesson_coach_failed: CoachingEventProperties;
	guide_demo_started: { guide_id: string; demo_id: string; locale: Locale };
	guide_demo_completed: { guide_id: string; demo_id: string; locale: Locale };
	guide_next_step_clicked: {
		guide_id: string;
		destination_kind: "free_lesson" | "related_lesson" | "course";
		lesson_id?: string;
	};
	preview_exercise_started: {
		lesson_id: string;
		scenario_id: string;
		scenario_version: number;
	};
	preview_exercise_submitted: {
		lesson_id: string;
		scenario_id: string;
		scenario_version: number;
		result: "practiced" | "demonstrated";
	};
	lesson_renderer_changed: {
		lesson_id: string;
		scenario_id: string;
		scenario_version: number;
		renderer: "2d" | "3d";
		reason: "selected" | "unavailable";
	};
	lesson_exercise_started: {
		lesson_id: string;
		scenario_id: string;
		scenario_version: number;
	};
	lesson_exercise_submitted: {
		lesson_id: string;
		scenario_id: string;
		scenario_version: number;
		criteria_met: number;
		criteria_total: number;
		result: "practiced" | "demonstrated";
	};
	lesson_hint_opened: {
		lesson_id: string;
		scenario_id: string;
		scenario_version: number;
		stage: "prediction" | "guided" | "independent";
	};
	lesson_exercise_save_failed: { lesson_id: string; reason: LearningFailure };
	page_viewed: {
		route_name: AnalyticsRouteName;
		path: string;
		locale: Locale;
	};
	locale_changed: {
		from_locale: Locale;
		to_locale: Locale;
	};
	auth_sign_in_opened: {
		surface: "header" | "lesson_access" | "pricing" | "lesson_completion";
	};
	auth_sign_in_completed: {
		provider: "neon";
		method: "email_otp" | "google";
	};
	auth_session_established: {
		provider: "neon";
	};
	visual_lesson_scene_started: VisualLessonEventProperties & {
		mode: VisualLessonPlaybackMode;
	};
	visual_lesson_scene_completed: VisualLessonEventProperties & {
		mode: VisualLessonPlaybackMode;
	};
	visual_lesson_explored: VisualLessonEventProperties;
	visual_lesson_interacted: VisualLessonEventProperties;
	visual_lesson_predicted: VisualLessonEventProperties & {
		kind: "choice" | "entry";
		correct: boolean;
	};
	visual_lesson_task_completed: VisualLessonEventProperties & {
		kind: "reach" | "answer";
		attempts: number;
	};
	/** The learner pauses a film; `scene_id` is the shot on screen. */
	visual_lesson_film_paused: VisualLessonEventProperties & {
		rate: number;
	};
	/** The learner takes a film back, to an earlier shot or the start of this one. */
	visual_lesson_scene_replayed: VisualLessonEventProperties & {
		from_scene_id: string;
	};
	/** The learner changes a film's speed; `scene_id` is the shot on screen. */
	visual_lesson_rate_changed: VisualLessonEventProperties & {
		from_rate: number;
		to_rate: number;
	};
	tradingflow_link_opened: Partial<LabEventProperties> & {
		surface:
			| "header"
			| "home_hero"
			| "lesson_practice"
			| "lesson_lab"
			| OptionsTradersSurface;
		lesson_id?: string;
		tool?: TradingFlowPractice["tool"];
	};
	/** A listed profile opened from an options-traders page; handles are public accounts shown there. */
	options_profile_opened: {
		surface: OptionsTradersSurface;
		placement: "post_author" | "traders_page" | "channel_list";
		platform: OptionsTradersPlatform;
		handle: string;
		rank?: number;
	};
	/** A saved X post, or a listed Reddit post or YouTube video, opened; `position` is its 1-based place in that list. */
	options_post_opened: {
		surface: OptionsTradersSurface;
		placement: "feed" | "traders_page";
		platform: OptionsTradersPlatform;
		post_id: string;
		position: number;
		handle?: string;
		subreddit?: string;
	};
	options_subreddit_opened: {
		surface: "options_traders_reddit";
		placement: "post" | "subreddit_list";
		subreddit: string;
	};
	/** A link toward the Claude connector: its directory listing, the /connector page or the post. */
	connector_link_opened: {
		surface: "home" | "blog";
		destination: "claude_directory" | "connector_page" | "blog_post";
	};
	/** A list filter changed by the visitor. Search text is never sent, only that a search ran. */
	options_list_filtered: {
		surface: OptionsTradersSurface;
		filter: OptionsListFilter;
		value?: string;
		matching_profiles?: number;
		matching_posts: number;
	};
	lesson_opened: {
		lesson_id: string;
		lesson_order: number;
		access_tier: "free" | "preview" | "paid";
		access_state:
			| "allowed"
			| "signed_out"
			| "payment_required"
			| "billing_unavailable";
		media_available: boolean;
		locale: Locale;
	};
	lesson_video_started: {
		lesson_id: string;
		position_seconds: number;
	};
	lesson_video_completed: {
		lesson_id: string;
		duration_seconds: number;
	};
	lesson_completed: {
		lesson_id: string;
		lesson_order: number;
	};
	lesson_progress_save_failed: {
		lesson_id: string;
		reason: "signed_out" | "access_denied" | "unavailable";
	};
	billing_action_started: {
		action: BillingAction;
	};
	billing_action_redirected: {
		action: BillingAction;
	};
	billing_action_failed: {
		action: BillingAction;
		reason: BillingActionFailureReason;
	};
	course_pass_access_verified: {
		course_id: "tradingflow-foundations";
		source: "checkout_return" | "restore" | "existing";
	};
	server_route_timing: {
		surface: "course_progress";
		operation: "course_progress_read";
		duration_ms: number;
		status: "ok" | "unavailable";
		signed_in: boolean;
	};
	analytics_consent_updated: {
		status: "granted";
	};
};

export type AnalyticsEventName = keyof AnalyticsEventMap;

export const ANALYTICS_EVENT_NAMES = {
	learning_read_finished: true,
	tradingflow_lab_viewed: true,
	tradingflow_lab_sample_viewed: true,
	guest_signup_prompt_shown: true,
	guest_signup_prompt_dismissed: true,
	guest_work_save_requested: true,
	guest_work_import_succeeded: true,
	guest_work_import_failed: true,
	lesson_coach_started: true,
	lesson_coach_feedback_viewed: true,
	lesson_coach_revision_saved: true,
	lesson_coach_cycle_completed: true,
	lesson_coach_failed: true,
	guide_demo_started: true,
	guide_demo_completed: true,
	guide_next_step_clicked: true,
	preview_exercise_started: true,
	preview_exercise_submitted: true,
	lesson_renderer_changed: true,
	lesson_exercise_started: true,
	lesson_exercise_submitted: true,
	lesson_hint_opened: true,
	lesson_exercise_save_failed: true,
	page_viewed: true,
	locale_changed: true,
	auth_sign_in_opened: true,
	auth_sign_in_completed: true,
	auth_session_established: true,
	visual_lesson_scene_started: true,
	visual_lesson_scene_completed: true,
	visual_lesson_explored: true,
	visual_lesson_interacted: true,
	visual_lesson_predicted: true,
	visual_lesson_task_completed: true,
	visual_lesson_film_paused: true,
	visual_lesson_scene_replayed: true,
	visual_lesson_rate_changed: true,
	tradingflow_link_opened: true,
	options_profile_opened: true,
	options_post_opened: true,
	options_subreddit_opened: true,
	connector_link_opened: true,
	options_list_filtered: true,
	lesson_opened: true,
	lesson_video_started: true,
	lesson_video_completed: true,
	lesson_completed: true,
	lesson_progress_save_failed: true,
	billing_action_started: true,
	billing_action_redirected: true,
	billing_action_failed: true,
	course_pass_access_verified: true,
	server_route_timing: true,
	analytics_consent_updated: true,
} satisfies Record<AnalyticsEventName, true>;

export const ANALYTICS_EVENT_PROPERTY_KEYS = {
	learning_read_finished: [
		"operation",
		"outcome",
		"attempt",
		"duration_ms",
		"failure_category",
		"http_status",
	],
	tradingflow_lab_viewed: labPropertyKeys,
	tradingflow_lab_sample_viewed: labPropertyKeys,
	guest_signup_prompt_shown: ["lesson_id"],
	guest_signup_prompt_dismissed: ["lesson_id"],
	guest_work_save_requested: ["lesson_id", "intent"],
	guest_work_import_succeeded: ["lesson_id", "intent", "completed"],
	guest_work_import_failed: ["lesson_id", "reason"],
	lesson_coach_started: coachingPropertyKeys,
	lesson_coach_feedback_viewed: coachingPropertyKeys,
	lesson_coach_revision_saved: coachingPropertyKeys,
	lesson_coach_cycle_completed: coachingPropertyKeys,
	lesson_coach_failed: coachingPropertyKeys,
	guide_demo_started: ["guide_id", "demo_id", "locale"],
	guide_demo_completed: ["guide_id", "demo_id", "locale"],
	guide_next_step_clicked: ["guide_id", "destination_kind", "lesson_id"],
	preview_exercise_started: ["lesson_id", "scenario_id", "scenario_version"],
	preview_exercise_submitted: [
		"lesson_id",
		"scenario_id",
		"scenario_version",
		"result",
	],
	lesson_renderer_changed: [
		"lesson_id",
		"scenario_id",
		"scenario_version",
		"renderer",
		"reason",
	],
	lesson_exercise_started: ["lesson_id", "scenario_id", "scenario_version"],
	lesson_exercise_submitted: [
		"lesson_id",
		"scenario_id",
		"scenario_version",
		"criteria_met",
		"criteria_total",
		"result",
	],
	lesson_hint_opened: ["lesson_id", "scenario_id", "scenario_version", "stage"],
	lesson_exercise_save_failed: ["lesson_id", "reason"],
	page_viewed: ["route_name", "path", "locale"],
	locale_changed: ["from_locale", "to_locale"],
	auth_sign_in_opened: ["surface"],
	auth_sign_in_completed: ["provider", "method"],
	auth_session_established: ["provider"],
	visual_lesson_scene_started: [
		"lesson_id",
		"scene_id",
		"locale",
		"surface",
		"mode",
	],
	visual_lesson_scene_completed: [
		"lesson_id",
		"scene_id",
		"locale",
		"surface",
		"mode",
	],
	visual_lesson_explored: ["lesson_id", "scene_id", "locale", "surface"],
	visual_lesson_interacted: ["lesson_id", "scene_id", "locale", "surface"],
	visual_lesson_predicted: [
		"lesson_id",
		"scene_id",
		"locale",
		"surface",
		"kind",
		"correct",
	],
	visual_lesson_task_completed: [
		"lesson_id",
		"scene_id",
		"locale",
		"surface",
		"kind",
		"attempts",
	],
	visual_lesson_film_paused: [
		"lesson_id",
		"scene_id",
		"locale",
		"surface",
		"rate",
	],
	visual_lesson_scene_replayed: [
		"lesson_id",
		"scene_id",
		"locale",
		"surface",
		"from_scene_id",
	],
	visual_lesson_rate_changed: [
		"lesson_id",
		"scene_id",
		"locale",
		"surface",
		"from_rate",
		"to_rate",
	],
	tradingflow_link_opened: ["surface", "tool", ...labPropertyKeys],
	options_profile_opened: [
		"surface",
		"placement",
		"platform",
		"handle",
		"rank",
	],
	options_post_opened: [
		"surface",
		"placement",
		"platform",
		"post_id",
		"position",
		"handle",
		"subreddit",
	],
	options_subreddit_opened: ["surface", "placement", "subreddit"],
	connector_link_opened: ["surface", "destination"],
	options_list_filtered: [
		"surface",
		"filter",
		"value",
		"matching_profiles",
		"matching_posts",
	],
	lesson_opened: [
		"lesson_id",
		"lesson_order",
		"access_tier",
		"access_state",
		"media_available",
		"locale",
	],
	lesson_video_started: ["lesson_id", "position_seconds"],
	lesson_video_completed: ["lesson_id", "duration_seconds"],
	lesson_completed: ["lesson_id", "lesson_order"],
	lesson_progress_save_failed: ["lesson_id", "reason"],
	billing_action_started: ["action"],
	billing_action_redirected: ["action"],
	billing_action_failed: ["action", "reason"],
	course_pass_access_verified: ["course_id", "source"],
	server_route_timing: [
		"surface",
		"operation",
		"duration_ms",
		"status",
		"signed_in",
	],
	analytics_consent_updated: ["status"],
} satisfies {
	[EventName in AnalyticsEventName]: readonly (keyof AnalyticsEventMap[EventName])[];
};

const PRESERVED_POSTHOG_PROPERTY_KEYS = new Set([
	"app",
	"environment",
	"event_schema_version",
	"release",
	"runtime",
	"token",
	"distinct_id",
	"groups",
]);

export function pruneAnalyticsEventProperties(
	eventName: AnalyticsEventName,
	properties: Record<string, unknown>,
): void {
	redactAnalyticsPersonProperties(properties.$set);
	redactAnalyticsPersonProperties(properties.$set_once);
	const allowedKeys = new Set([
		...ANALYTICS_EVENT_PROPERTY_KEYS[eventName],
		...PRESERVED_POSTHOG_PROPERTY_KEYS,
	]);
	for (const key of Object.keys(properties)) {
		if (key.startsWith("$") || allowedKeys.has(key)) continue;
		delete properties[key];
	}
}

export function isRegisteredAnalyticsEvent(eventName: unknown): boolean {
	if (typeof eventName !== "string") return false;
	return (
		eventName.startsWith("$") || Object.hasOwn(ANALYTICS_EVENT_NAMES, eventName)
	);
}

export type CaptureAnalyticsEvent = <EventName extends AnalyticsEventName>(
	event: EventName,
	properties: AnalyticsEventMap[EventName],
) => boolean;

export function analyticsEnvironment(hostname: string): AnalyticsEnvironment {
	if (hostname === "tradely.ai" || hostname === "www.tradely.ai") {
		return "production";
	}
	if (hostname === "localhost" || hostname === "127.0.0.1") return "local";
	return "preview";
}

export function analyticsRouteName(pathname: string): AnalyticsRouteName {
	if (pathname === "/guides" || pathname === "/guides/") return "guides";
	if (pathname.startsWith("/guides/")) return "guide";
	if (pathname === "/") return "home";
	if (pathname === "/options-traders") return "options_traders";
	if (pathname === "/options-traders/reddit") return "options_traders_reddit";
	if (pathname === "/options-traders/youtube") return "options_traders_youtube";
	if (pathname === "/options-traders/traders") return "options_traders_list";
	if (pathname === "/courses/tradingflow-foundations") return "course";
	if (pathname.startsWith("/learn/")) return "lesson";
	if (pathname === "/pricing") return "pricing";
	if (pathname === "/auth/sign-in") return "auth_sign_in";
	if (pathname === "/privacy") return "privacy";
	if (pathname === "/terms") return "terms";
	if (pathname === "/risk-disclosure") return "risk_disclosure";
	if (pathname === "/cookies") return "cookies";
	if (pathname === "/connector") return "connector";
	return "not_found";
}

export function canonicalAnalyticsPath(pathname: string): string {
	if (pathname === "/") return pathname;
	return pathname.replace(/\/+$/, "") || "/";
}

export function sanitizeAnalyticsUrl(value: unknown): unknown {
	if (typeof value !== "string") return value;
	try {
		const url = new URL(value);
		return `${url.origin}${canonicalAnalyticsPath(url.pathname)}`;
	} catch {
		return canonicalAnalyticsPath(value.split(/[?#]/, 1)[0] ?? "/");
	}
}

const URL_LIKE_SYSTEM_PROPERTY_PATTERN = /(?:url|referrer)$/i;

export function sanitizeAnalyticsEventUrlProperties(
	properties: Record<string, unknown>,
): void {
	for (const [key, value] of Object.entries(properties)) {
		if (
			key.startsWith("$") &&
			(URL_LIKE_SYSTEM_PROPERTY_PATTERN.test(key) ||
				key === "$pathname" ||
				key === "$initial_pathname")
		) {
			properties[key] = sanitizeAnalyticsUrl(value);
		}
	}
}

export function billingActionFailureReason(
	error: unknown,
): BillingActionFailureReason {
	if (!(error instanceof Error)) return "unavailable";
	const message = error.message.toLowerCase();
	if (message.includes("sign in")) return "sign_in_required";
	if (message.includes("already active")) return "already_active";
	if (message.includes("no stripe customer")) return "no_customer";
	if (message.includes("no verified lifetime purchase")) return "not_found";
	return "unavailable";
}
