import { assign, emit, setup } from "xstate";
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
  | { type: "DOWNLOAD_ERROR"; details?: string };

export const SCREEN_STEP_IDS = {
  title: "title",
  review: "review",
  complete: "complete",
} as const;

export type FormMachineEmitted =
  | { type: "formStarted"; toStepId: string }
  | { type: "stepChanged"; fromStepId: string | null; toStepId: string | null }
  | { type: "formDownloaded" }
  | { type: "downloadFailed"; details?: string };

interface CreateFormMachineOptions {
  id: string;
  steps: readonly Step[];
}

export type FormMachine = ReturnType<typeof createFormMachine>;

/**
 * Creates a flat state machine for a multi-step form.
 *
 * Navigation between steps is driven externally: the caller computes the
 * target step using `findNextStepIndex` / `findPrevStepIndex` and dispatches
 * `GOTO_STEP`, `GOTO_REVIEW`, or `GOTO_TITLE`. This keeps guard
 * evaluation (which depends on live form data) outside the machine.
 */
export function createFormMachine({ id, steps }: CreateFormMachineOptions) {
  const firstStepId = steps[0].id;

  return setup({
    types: {
      context: {} as FormMachineContext,
      events: {} as FormMachineEvent,
      emitted: {} as FormMachineEmitted,
      tags: "unsaved" as const,
    },
    actions: {
      setCurrentStep: assign({
        currentStepId: ({ event }) =>
          event.type === "GOTO_STEP" ? event.stepId : null,
      }),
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
              emit({ type: "formStarted", toStepId: firstStepId }),
            ],
          },
        },
      },
      filling: {
        on: {
          GOTO_STEP: {
            actions: [
              emit(({ context, event }) => ({
                type: "stepChanged",
                fromStepId: context.currentStepId,
                toStepId: event.stepId,
              })),
              "setCurrentStep",
            ],
          },
          GOTO_REVIEW: {
            target: "review",
            actions: emit(({ context }) => ({
              type: "stepChanged",
              fromStepId: context.currentStepId,
              toStepId: SCREEN_STEP_IDS.review,
            })),
          },
          GOTO_TITLE: {
            target: "title",
            actions: emit(({ context }) => ({
              type: "stepChanged",
              fromStepId: context.currentStepId,
              toStepId: SCREEN_STEP_IDS.title,
            })),
          },
        },
      },
      review: {
        on: {
          EDIT_STEP: {
            target: "editing",
            actions: [
              emit(({ event }) => ({
                type: "stepChanged",
                fromStepId: SCREEN_STEP_IDS.review,
                toStepId: event.stepId,
              })),
              assign({ editingStepId: ({ event }) => event.stepId }),
            ],
          },
          DOWNLOAD: "downloading",
          GOTO_STEP: {
            target: "filling",
            actions: [
              emit(({ event }) => ({
                type: "stepChanged",
                fromStepId: SCREEN_STEP_IDS.review,
                toStepId: event.stepId,
              })),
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
              emit(({ context }) => ({
                type: "stepChanged",
                fromStepId: context.editingStepId,
                toStepId: SCREEN_STEP_IDS.review,
              })),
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
              emit({
                type: "stepChanged",
                fromStepId: SCREEN_STEP_IDS.review,
                toStepId: SCREEN_STEP_IDS.complete,
              }),
              emit({ type: "formDownloaded" }),
            ],
          },
          DOWNLOAD_ERROR: {
            target: "review",
            actions: emit(({ event }) => ({
              type: "downloadFailed",
              details: event.details,
            })),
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
