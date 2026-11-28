import type { Step } from "#constants/forms";
import {
  type AttemptReport,
  type FormMachineContext,
  type FormStartedReport,
  getPhase,
  type ProvidedFormActions,
  SCREEN_STEP_IDS,
  type StepChangeReport,
  timedStepIdOf,
} from "#lib/forms/createFormMachine";
import type { FormAttemptSummary, FormEvent } from "./formEventSchema";

type Placement = FormEvent["placement"];
type ErrorType = NonNullable<FormEvent["error_type"]>;

const summaries = new Map<string, FormAttemptSummary>();

export function getAttemptSummary(
  formId: string,
): FormAttemptSummary | undefined {
  return summaries.get(formId);
}

function sendEvent(event: FormEvent) {
  if (typeof navigator === "undefined" || !navigator.sendBeacon) return;
  navigator.sendBeacon("/api/events", JSON.stringify(event));
}

export function trackBlankDownload(formId: string, placement: Placement) {
  sendEvent({ event: "blank_downloaded", form_id: formId, placement });
}

export function trackStepsLoadFailed(formId: string, placement: Placement) {
  sendEvent({
    event: "error_occurred",
    form_id: formId,
    placement,
    error_type: "steps_load_failed",
  });
}

interface CreateFormTrackerOptions {
  formId: string;
  steps: readonly Step[];
  placement: Placement;
}

/**
 * Times each step and sends anonymous events. The form machine decides
 * what to report through its `report*` actions; this tracker supplies them
 * as `actions`. Each `ms_active_on_step` covers a separate stretch of active
 * time, so adding them up for one attempt gives its total across sittings.
 */
export function createFormTracker({
  formId,
  steps,
  placement,
}: CreateFormTrackerOptions) {
  let attemptId: string | null = null;
  let startedAttemptId: string | null = null;
  let stepId: string | null = null;
  let stepStartedAt = 0;
  let activeMs = 0;
  let runningSince: number | null = null;
  let backCount = 0;
  let slowestStep: { id: string; ms: number } | null = null;

  const send = (event: Omit<FormEvent, "form_id" | "placement">) =>
    sendEvent({
      form_id: formId,
      placement,
      ...(attemptId ? { attempt_id: attemptId } : {}),
      ...event,
    });

  const stepFields = () => (stepId ? { step_id: stepId } : {});

  const positionOf = (id: string) => {
    if (id === SCREEN_STEP_IDS.title) return 0;
    if (id === SCREEN_STEP_IDS.review) return steps.length + 1;
    if (id === SCREEN_STEP_IDS.complete) return steps.length + 2;
    return steps.findIndex((step) => step.id === id) + 1;
  };

  const isTimed = (id: string) =>
    id !== SCREEN_STEP_IDS.title && id !== SCREEN_STEP_IDS.complete;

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
    stepId = id;
    stepStartedAt = elapsed();
    if (id) resume();
    else pause();
  };

  const updateSummary = () => {
    summaries.set(formId, {
      active_ms: Math.round(elapsed()),
      slowest_step_id: slowestStep?.id,
      slowest_step_ms: slowestStep?.ms,
      back_count: backCount,
    });
  };

  const trackError = (errorType: ErrorType, fieldName?: string) => {
    send({
      event: "error_occurred",
      error_type: errorType,
      ...stepFields(),
      ...(fieldName ? { field_name: fieldName } : {}),
    });
  };

  const actions: ProvidedFormActions = {
    reportFormStarted: (_, report: FormStartedReport) => {
      attemptId = report.attemptId;
      if (attemptId !== startedAttemptId) {
        startedAttemptId = attemptId;
        send({ event: "form_started" });
      }
      enterStep(report.stepId);
    },
    reportStepChange: (_, report: StepChangeReport) => {
      const { fromStepId, toStepId } = report;
      attemptId = report.attemptId;
      const ms = msOnStep();
      if (
        fromStepId !== SCREEN_STEP_IDS.review &&
        (!slowestStep || ms > slowestStep.ms)
      ) {
        slowestStep = { id: fromStepId, ms };
      }
      if (positionOf(toStepId) < positionOf(fromStepId)) backCount++;
      send({
        event: "step_changed",
        step_id: fromStepId,
        to_step_id: toStepId,
        ms_active_on_step: ms,
      });
      enterStep(isTimed(toStepId) ? toStepId : null);
      updateSummary();
    },
    reportFormDownloaded: (_, report: AttemptReport) => {
      attemptId = report.attemptId;
      send({ event: "form_downloaded" });
    },
    reportDownloadFailed: (_, report: AttemptReport) => {
      attemptId = report.attemptId;
      trackError("download_failed");
    },
  };

  /** Picks up timing from the machine's first snapshot. */
  const onStart = ({
    value,
    context,
  }: {
    value: unknown;
    context: FormMachineContext;
  }) => {
    attemptId = context.attemptId ?? null;
    startedAttemptId = attemptId;
    enterStep(timedStepIdOf(getPhase(value), context));
  };

  const connect = () => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") pause();
      else resume();
    };
    const onPageHide = () => {
      if (!stepId) return;
      send({
        event: "page_closed",
        ...stepFields(),
        ms_active_on_step: msOnStep(),
      });
      stepStartedAt = elapsed();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
    };
  };

  return { actions, onStart, trackError, connect };
}

export type FormTracker = ReturnType<typeof createFormTracker>;
