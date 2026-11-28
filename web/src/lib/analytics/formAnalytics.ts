import type { Actor } from "xstate";
import type { Step } from "#constants/forms";
import {
  type FormMachine,
  type FormMachineContext,
  type FormPhase,
  getPhase,
  SCREEN_STEP_IDS,
} from "#lib/forms/createFormMachine";
import type { FormAttemptSummary, FormEvent } from "./formEventSchema";

type ErrorType = NonNullable<FormEvent["error_type"]>;

const UNTIMED_STEP_IDS = new Set<string>([
  SCREEN_STEP_IDS.title,
  SCREEN_STEP_IDS.complete,
]);

function sendEvent(event: FormEvent) {
  if (typeof navigator === "undefined" || !navigator.sendBeacon) return;
  navigator.sendBeacon("/api/events", JSON.stringify(event));
}

export function trackBlankDownload(formId: string) {
  sendEvent({ event: "blank_downloaded", form_id: formId });
}

export function trackStepsLoadFailed(formId: string) {
  sendEvent({
    event: "error_occurred",
    form_id: formId,
    error_type: "steps_load_failed",
  });
}

function stepIdOf(phase: FormPhase, context: FormMachineContext) {
  if (phase === "filling") return context.currentStepId;
  if (phase === "editing") return context.editingStepId;
  if (phase === "review") return SCREEN_STEP_IDS.review;
  return null;
}

interface CreateFormTrackerOptions {
  formId: string;
  steps: readonly Step[];
}

export function createFormTracker({ formId, steps }: CreateFormTrackerOptions) {
  let attemptId: string | null = null;
  let stepId: string | null = null;
  let stepStartedAt = 0;
  let activeMs = 0;
  let runningSince: number | null = null;
  let backCount = 0;
  let slowestStep: { id: string; ms: number } | null = null;

  const send = (event: Omit<FormEvent, "form_id">) =>
    sendEvent({
      form_id: formId,
      attempt_id: attemptId ?? undefined,
      ...event,
    });

  const positionOf = (id: string) => {
    if (id === SCREEN_STEP_IDS.title) return 0;
    if (id === SCREEN_STEP_IDS.review) return steps.length + 1;
    if (id === SCREEN_STEP_IDS.complete) return steps.length + 2;
    return steps.findIndex((step) => step.id === id) + 1;
  };

  const elapsed = () =>
    activeMs + (runningSince === null ? 0 : performance.now() - runningSince);

  const pause = () => {
    if (runningSince === null) return;
    activeMs += performance.now() - runningSince;
    runningSince = null;
  };

  const resume = () => {
    if (runningSince !== null || !stepId) return;
    if (document.visibilityState === "hidden") return;
    runningSince = performance.now();
  };

  const msOnStep = () => Math.round(elapsed() - stepStartedAt);

  const enterStep = (id: string | null) => {
    stepId = id && !UNTIMED_STEP_IDS.has(id) ? id : null;
    stepStartedAt = elapsed();
    if (stepId) resume();
    else pause();
  };

  const trackError = (errorType: ErrorType, fieldName?: string) => {
    send({
      event: "error_occurred",
      error_type: errorType,
      step_id: stepId ?? undefined,
      field_name: fieldName,
    });
  };

  const getSummary = (): FormAttemptSummary => ({
    active_ms: Math.round(elapsed()),
    slowest_step_id: slowestStep?.id,
    slowest_step_ms: slowestStep?.ms,
    back_count: backCount,
  });

  const connect = (actor: Actor<FormMachine>) => {
    const readAttemptId = () => actor.getSnapshot().context.attemptId ?? null;
    const { value, context } = actor.getSnapshot();
    attemptId = readAttemptId();
    enterStep(stepIdOf(getPhase(value), context));

    const subscriptions = [
      actor.on("formStarted", () => {
        const isNewAttempt = readAttemptId() !== attemptId;
        attemptId = readAttemptId();
        if (isNewAttempt) send({ event: "form_started" });
        enterStep(actor.getSnapshot().context.currentStepId);
      }),
      actor.on("stepChanged", ({ fromStepId, toStepId }) => {
        attemptId = readAttemptId();
        if (fromStepId) {
          const ms = msOnStep();
          if (
            fromStepId !== SCREEN_STEP_IDS.review &&
            (!slowestStep || ms > slowestStep.ms)
          ) {
            slowestStep = { id: fromStepId, ms };
          }
          if (toStepId && positionOf(toStepId) < positionOf(fromStepId)) {
            backCount++;
          }
          send({
            event: "step_changed",
            step_id: fromStepId,
            to_step_id: toStepId ?? undefined,
            ms_active_on_step: ms,
          });
        }
        enterStep(toStepId);
      }),
      actor.on("formDownloaded", () => send({ event: "form_downloaded" })),
      actor.on("downloadFailed", () => trackError("download_failed")),
    ];

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") pause();
      else resume();
    };
    const onPageHide = () => {
      if (!stepId) return;
      send({
        event: "page_closed",
        step_id: stepId,
        ms_active_on_step: msOnStep(),
      });
      stepStartedAt = elapsed();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);

    return () => {
      for (const subscription of subscriptions) subscription.unsubscribe();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
    };
  };

  return { connect, trackError, getSummary };
}
