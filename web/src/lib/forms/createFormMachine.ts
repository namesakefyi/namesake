import { assign, setup } from "xstate";
import type { Step } from "#constants/forms";
import { createAttemptId } from "./createAttemptId";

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
 * every step change has both ends.
 */
export const SCREEN_STEP_IDS = {
  title: "title",
  review: "review",
  complete: "complete",
} as const;

export interface StepChangeReport {
  fromStepId: string;
  toStepId: string;
}

interface CreateFormMachineOptions {
  id: string;
  steps: readonly Step[];
}

export type FormMachine = ReturnType<typeof createFormMachine>;

export type ProvidedFormActions = NonNullable<
  Parameters<FormMachine["provide"]>[0]["actions"]
>;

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
    params: (args: ReportArgs): StepChangeReport => ({
      fromStepId: resolveStepId(from, args),
      toStepId: resolveStepId(to, args),
    }),
  });

  const currentStep = ({ context }: ReportArgs) => context.currentStepId;
  const editingStep = ({ context }: ReportArgs) => context.editingStepId;
  const eventStep = ({ event }: ReportArgs) =>
    "stepId" in event ? event.stepId : null;

  return setup({
    types: {
      context: {} as FormMachineContext,
      events: {} as FormMachineEvent,
      tags: "unsaved" as const,
    },
    actions: {
      setCurrentStep: assign({
        currentStepId: ({ event }) =>
          event.type === "GOTO_STEP" ? event.stepId : null,
      }),
      reportFormStarted: () => {},
      reportStepChange: (_, _report: StepChangeReport) => {},
      reportFormDownloaded: () => {},
      reportDownloadFailed: () => {},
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
              "reportFormStarted",
            ],
          },
        },
      },
      filling: {
        on: {
          GOTO_STEP: {
            actions: [
              reportStepChange(currentStep, eventStep),
              "setCurrentStep",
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
              reportStepChange(SCREEN_STEP_IDS.review, eventStep),
              assign({
                editingStepId: ({ event }) =>
                  event.type === "EDIT_STEP" ? event.stepId : null,
              }),
            ],
          },
          DOWNLOAD: "downloading",
          GOTO_STEP: {
            target: "filling",
            actions: [
              reportStepChange(SCREEN_STEP_IDS.review, eventStep),
              "setCurrentStep",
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
        tags: "unsaved",
        on: {
          DOWNLOAD_DONE: {
            target: "complete",
            actions: [
              reportStepChange(
                SCREEN_STEP_IDS.review,
                SCREEN_STEP_IDS.complete,
              ),
              "reportFormDownloaded",
            ],
          },
          DOWNLOAD_ERROR: {
            target: "review",
            actions: "reportDownloadFailed",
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
export function getPhase(stateValue: unknown): FormPhase {
  if (typeof stateValue === "string") return stateValue as FormPhase;
  if (typeof stateValue === "object" && stateValue !== null) {
    return Object.keys(stateValue)[0] as FormPhase;
  }
  return "title";
}
