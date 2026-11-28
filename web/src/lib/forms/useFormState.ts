import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createActor } from "xstate";
import type { Step } from "#constants/forms";
import { getFormProgress, saveFormProgress } from "#db/database";
import {
  createAttemptId,
  createFormMachine,
  type FormMachine,
  type FormMachineContext,
  type FormPhase,
  getPhase,
  type ProvidedFormActions,
} from "./createFormMachine";
import { getVisibleStepIds } from "./resolveFormVisibility";
import { findNextStepIndex, findPrevStepIndex } from "./stepNavigation";

type FormActor = ReturnType<typeof createActor<FormMachine>>;
type FormSnapshot = ReturnType<FormActor["getSnapshot"]>;

export interface FormStateAnalytics {
  /** Implementations of the machine's `report*` actions. */
  actions: ProvidedFormActions;
  /** Called once with the first snapshot, which may be restored progress. */
  onStart: (snapshot: FormSnapshot) => void;
}

export interface UseFormStateReturn {
  /** Whether the hook is still loading persisted state from IndexedDB. */
  isLoading: boolean;
  /** The current top-level machine phase (title, filling, review, etc.). */
  phase: FormPhase;
  /** Send an event to the machine. */
  send: FormActor["send"];
  /** The active step (for filling/editing phases), or null. */
  activeStep: Step | null;
  /** The active step ID, or null. */
  activeStepId: string | null;
  /** 1-based index of the current step among visible steps (0 for title/review). */
  currentStepIndex: number;
  /** Total number of visible form steps. */
  totalSteps: number;
  /** All steps. */
  steps: readonly Step[];
  /** Navigate forward, evaluating guards with live form data. */
  goNext: () => void;
  /** Navigate backward, evaluating guards with live form data. */
  goBack: () => void;
}

export interface PersistedSnapshot {
  isLoading: boolean;
  savedSnapshot: unknown;
}

export function usePersistedSnapshot(formId: string): PersistedSnapshot {
  const [savedSnapshot, setSavedSnapshot] = useState<unknown>(undefined);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (typeof indexedDB === "undefined") {
      setIsLoading(false);
      return;
    }

    getFormProgress(formId)
      .then((snapshot) => {
        if (snapshot) setSavedSnapshot(snapshot);
      })
      .catch((error) => {
        console.error(
          `Failed to load form progress for "${formId}" from IndexedDB:`,
          error,
        );
      })
      .finally(() => setIsLoading(false));
  }, [formId]);

  return { isLoading, savedSnapshot };
}

/** Drops saved progress on a step the form no longer has. Answers are kept. */
function restorableSnapshot(snapshot: unknown, steps: readonly Step[]) {
  if (!snapshot) return undefined;
  const context = (snapshot as { context?: FormMachineContext } | undefined)
    ?.context;
  const stepIds = [context?.currentStepId, context?.editingStepId];
  if (!stepIds.every((id) => !id || steps.some((step) => step.id === id))) {
    return undefined;
  }
  const savedValue = (snapshot as { value?: unknown } | undefined)?.value;
  const phase = getPhase(savedValue);
  const value = phase === "downloading" ? "review" : phase;
  const needsAttemptId = Boolean(context?.currentStepId && !context.attemptId);
  if (value === savedValue && !needsAttemptId) return snapshot;
  return {
    ...(snapshot as object),
    value,
    context: {
      ...context,
      attemptId: needsAttemptId ? createAttemptId() : context?.attemptId,
    },
  };
}

// Creates the XState actor, restores it from a snapshot if available,
// and persists each state transition back to IndexedDB.
function useFormActor(
  machine: FormMachine,
  savedSnapshot: unknown,
  isLoading: boolean,
  formId: string,
  onStart?: (snapshot: FormSnapshot) => void,
) {
  const actorRef = useRef<FormActor | null>(null);
  const [state, setState] = useState<FormSnapshot | null>(null);

  useEffect(() => {
    if (isLoading) return;

    const actor = createActor(machine, {
      ...(savedSnapshot ? { snapshot: savedSnapshot as any } : {}),
    });

    actorRef.current = actor;

    const persist = () => {
      if (typeof indexedDB === "undefined") return;
      saveFormProgress(formId, actor.getPersistedSnapshot()).catch((error) => {
        console.error(
          `Failed to save form progress for "${formId}" to IndexedDB:`,
          error,
        );
      });
    };

    const subscription = actor.subscribe((snapshot) => {
      setState(snapshot);
      persist();
    });

    actor.start();
    setState(actor.getSnapshot());
    onStart?.(actor.getSnapshot());
    persist();

    return () => {
      subscription.unsubscribe();
      actor.stop();
      actorRef.current = null;
    };
  }, [isLoading, savedSnapshot, machine, formId, onStart]);

  const send: FormActor["send"] = useCallback((event) => {
    actorRef.current?.send(event);
  }, []);

  return { actorRef, state, send };
}

export function useFormState(
  formId: string,
  steps: readonly Step[],
  getFormData: () => Record<string, any>,
  { isLoading, savedSnapshot }: PersistedSnapshot,
  analytics?: FormStateAnalytics,
): UseFormStateReturn {
  const machine = useMemo(() => {
    const formMachine = createFormMachine({ id: formId, steps });
    return analytics
      ? formMachine.provide({ actions: analytics.actions })
      : formMachine;
  }, [formId, steps, analytics]);

  const restoredSnapshot = useMemo(
    () => restorableSnapshot(savedSnapshot, steps),
    [savedSnapshot, steps],
  );

  const { actorRef, state, send } = useFormActor(
    machine,
    restoredSnapshot,
    isLoading,
    formId,
    analytics?.onStart,
  );

  const context = state?.context as FormMachineContext | undefined;
  const phase = state ? getPhase(state.value) : "title";

  const activeStepId =
    phase === "editing"
      ? (context?.editingStepId ?? null)
      : (context?.currentStepId ?? null);

  const activeStep = steps.find((s) => s.id === activeStepId) ?? null;

  const visibleStepIds = getVisibleStepIds(steps, getFormData());

  const currentStepIndex = activeStepId
    ? visibleStepIds.indexOf(activeStepId) + 1
    : 0;

  const totalSteps = visibleStepIds.length;

  const goNext = useCallback(() => {
    const currentId = actorRef.current?.getSnapshot().context.currentStepId;
    if (!currentId) return;
    const currentIndex = steps.findIndex((s) => s.id === currentId);
    if (currentIndex === -1) return;

    const visible = getVisibleStepIds(steps, getFormData());
    const nextIndex = findNextStepIndex(steps, currentIndex, visible);
    const isLastStep = nextIndex === -1;
    if (isLastStep) {
      send({ type: "GOTO_REVIEW" });
    } else {
      send({ type: "GOTO_STEP", stepId: steps[nextIndex].id });
    }
  }, [steps, getFormData, send, actorRef]);

  const goBack = useCallback(() => {
    const snapshot = actorRef.current?.getSnapshot();
    const currentId = snapshot?.context.currentStepId;
    if (!currentId) return;

    if (snapshot?.value === "review") {
      send({ type: "GOTO_STEP", stepId: currentId });
      return;
    }

    const currentIndex = steps.findIndex((s) => s.id === currentId);
    if (currentIndex === -1) return;

    const visible = getVisibleStepIds(steps, getFormData());
    const prevIndex = findPrevStepIndex(steps, currentIndex, visible);
    const isFirstStep = prevIndex === -1;
    if (isFirstStep) {
      send({ type: "GOTO_TITLE" });
    } else {
      send({ type: "GOTO_STEP", stepId: steps[prevIndex].id });
    }
  }, [steps, getFormData, send, actorRef]);

  return {
    isLoading,
    phase,
    send,
    activeStep,
    activeStepId,
    currentStepIndex,
    totalSteps,
    steps,
    goNext,
    goBack,
  };
}
