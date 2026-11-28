import type { IDBPTransaction } from "idb";
import { createAttemptId } from "#lib/forms/createAttemptId";
import type { Migration } from "../types";
import { FORM_PROGRESS_STORE } from "../types";

const INTERRUPTED_PHASES = new Set(["submitting", "downloading"]);

interface SavedMachineState {
  value?: unknown;
  context?: { currentStepId?: string | null; attemptId?: string | null };
}

export const migration: Migration = async (_db, tx) => {
  const store = (
    tx as unknown as IDBPTransaction<any, any, "versionchange">
  ).objectStore(FORM_PROGRESS_STORE);

  const records = await store.getAll();
  await Promise.all(
    records
      .filter((record) => record.machineState)
      .map(({ machineState, ...record }) => {
        const state = machineState as SavedMachineState;
        const context = state.context;
        return store.put({
          ...record,
          machineState: {
            ...state,
            value: INTERRUPTED_PHASES.has(state.value as string)
              ? "review"
              : state.value,
            context: context && {
              ...context,
              attemptId:
                context.attemptId ??
                (context.currentStepId ? createAttemptId() : null),
            },
          },
        });
      }),
  );
};
