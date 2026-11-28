import { assign, setup } from "xstate";
import type { Step } from "#constants/forms";

export type FormPhase =
  | "title"
  | "filling"
  | "review"
  | "editing"
  | "downloading"
  | "complete";

export interface FormMachineContext {
  currentStepId: string | null;
  editingStepId: string | null;
  attemptId?: string | null;
}

export type FormMachineEvent =
  | { type: "START" }
  | { type: "GOTO_STEP"; stepId: string }
  | { type: "GOTO_REVIEW" }
  | { type: "GOTO_TITLE" }
  | { type: "EDIT_STEP"; stepId: string }
  | { type: "SAVE_EDIT" }
  | { type: "DOWNLOAD" }
  | { type: "DOWNLOAD_DONE" }
  | { type: "DOWNLOAD_ERROR" };

/**
 * Screens that aren't form steps are reported as steps with these ids, so
 * every step change has both ends. Only the review screen is timed.
 */
export const SCREEN_STEP_IDS = {
  title: "title",
  review: "review",
  complete: "complete",
} as const;

export interface FormStartedReport {
  attemptId: string;
  stepId: string;
}

export interface StepChangeReport {
  attemptId: string | null;
  fromStepId: string;
  toStepId: string;
}

export interface AttemptReport {
  attemptId: string | null;
}

interface CreateFormMachineOptions {
  id: string;
  steps: readonly Step[];
}

export type FormMachine = ReturnType<typeof createFormMachine>;

export interface ProvidedFormActions {
  reportFormStarted: (args: unknown, report: FormStartedReport) => void;
  reportStepChange: (args: unknown, report: StepChangeReport) => void;
  reportFormDownloaded: (args: unknown, report: AttemptReport) => void;
  reportDownloadFailed: (args: unknown, report: AttemptReport) => void;
}

/** A random 32-character hex id, unrelated to the person or their device. */
export function createAttemptId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

/**
 * The step being timed for analytics in a given state: the active step
 * while filling or editing, the review screen while reviewing or
 * downloading, and none on the title or complete screens.
 */
export function timedStepIdOf(
  phase: FormPhase,
  context: FormMachineContext,
): string | null {
  if (phase === "filling") return context.currentStepId;
  if (phase === "editing") return context.editingStepId;
  if (phase === "review" || phase === "downloading") {
    return SCREEN_STEP_IDS.review;
  }
  return null;
}

/**
 * Creates a flat state machine for a multi-step form.
 *
 * Navigation between steps is driven externally: the caller computes the
 * target step using `findNextStepIndex` / `findPrevStepIndex` and dispatches
 * `GOTO_STEP`, `GOTO_REVIEW`, or `GOTO_TITLE`. This keeps guard
 * evaluation (which depends on live form data) outside the machine.
 *
 * Transitions report analytics through the `report*` actions, which do
 * nothing until an implementation is provided with `machine.provide()`.
 */
export function createFormMachine({ id, steps }: CreateFormMachineOptions) {
  const firstStepId = steps[0].id;

  type ReportArgs = { context: FormMachineContext; event: FormMachineEvent };
  type StepIdSource = string | ((args: ReportArgs) => string | null);

  const resolveStepId = (source: StepIdSource, args: ReportArgs) =>
    (typeof source === "string" ? source : source(args)) ?? "";

  const reportStepChange = (from: StepIdSource, to: StepIdSource) => ({
    type: "reportStepChange" as const,
    params: (args: ReportArgs) =>
      ({
        attemptId: args.context.attemptId ?? null,
        fromStepId: resolveStepId(from, args),
        toStepId: resolveStepId(to, args),
      }) satisfies StepChangeReport,
  });

  const currentStep = ({ context }: ReportArgs) => context.currentStepId;
  const editingStep = ({ context }: ReportArgs) => context.editingStepId;
  const eventStep = ({ event }: ReportArgs) =>
    "stepId" in event ? event.stepId : null;

  return setup({
    types: {
      context: {} as FormMachineContext,
      events: {} as FormMachineEvent,
    },
    actions: {
      reportFormStarted: (_, _report: FormStartedReport) => {},
      reportStepChange: (_, _report: StepChangeReport) => {},
      reportFormDownloaded: (_, _report: AttemptReport) => {},
      reportDownloadFailed: (_, _report: AttemptReport) => {},
    },
  }).createMachine({
    id,
    initial: "title",
    context: {
      currentStepId: null,
      editingStepId: null,
      attemptId: null,
    },
    states: {
      title: {
        on: {
          START: {
            target: "filling",
            actions: [
              assign({
                currentStepId: firstStepId,
                attemptId: ({ context }) =>
                  context.attemptId ?? createAttemptId(),
              }),
              {
                type: "reportFormStarted",
                params: ({ context }) => ({
                  attemptId: context.attemptId ?? "",
                  stepId: firstStepId,
                }),
              },
            ],
          },
        },
      },
      filling: {
        on: {
          GOTO_STEP: {
            actions: [
              reportStepChange(currentStep, eventStep),
              assign({
                currentStepId: ({ event }) =>
                  event.type === "GOTO_STEP" ? event.stepId : null,
              }),
            ],
          },
          GOTO_REVIEW: {
            target: "review",
            actions: reportStepChange(currentStep, SCREEN_STEP_IDS.review),
          },
          GOTO_TITLE: {
            target: "title",
            actions: reportStepChange(currentStep, SCREEN_STEP_IDS.title),
          },
        },
      },
      review: {
        on: {
          EDIT_STEP: {
            target: "editing",
            actions: [
              assign({
                editingStepId: ({ event }) =>
                  event.type === "EDIT_STEP" ? event.stepId : null,
              }),
              reportStepChange(SCREEN_STEP_IDS.review, eventStep),
            ],
          },
          DOWNLOAD: "downloading",
          GOTO_STEP: {
            target: "filling",
            actions: [
              assign({
                currentStepId: ({ event }) =>
                  event.type === "GOTO_STEP" ? event.stepId : null,
              }),
              reportStepChange(SCREEN_STEP_IDS.review, eventStep),
            ],
          },
        },
      },
      editing: {
        on: {
          SAVE_EDIT: {
            target: "review",
            actions: [
              reportStepChange(editingStep, SCREEN_STEP_IDS.review),
              assign({ editingStepId: null }),
            ],
          },
        },
      },
      downloading: {
        on: {
          DOWNLOAD_DONE: {
            target: "complete",
            actions: [
              reportStepChange(
                SCREEN_STEP_IDS.review,
                SCREEN_STEP_IDS.complete,
              ),
              {
                type: "reportFormDownloaded",
                params: ({ context }) => ({
                  attemptId: context.attemptId ?? null,
                }),
              },
            ],
          },
          DOWNLOAD_ERROR: {
            target: "review",
            actions: {
              type: "reportDownloadFailed",
              params: ({ context }) => ({
                attemptId: context.attemptId ?? null,
              }),
            },
          },
        },
      },
      complete: {
        type: "final",
      },
    },
  });
}

/**
 * Extracts the top-level phase from a machine state value.
 */
const RENAMED_PHASES: Record<string, FormPhase> = { submitting: "review" };

export function getPhase(stateValue: unknown): FormPhase {
  if (typeof stateValue === "string") {
    return RENAMED_PHASES[stateValue] ?? (stateValue as FormPhase);
  }
  if (typeof stateValue === "object" && stateValue !== null) {
    return Object.keys(stateValue)[0] as FormPhase;
  }
  return "title";
}
