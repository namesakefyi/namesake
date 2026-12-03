import { IDBFactory } from "fake-indexeddb";
import "fake-indexeddb/auto";
import { beforeEach, expect, it } from "vitest";
import { FORM_PROGRESS_STORE } from "../../types";
import { migration } from "../006-prepare-form-progress-for-analytics";
import { runMockMigration, writeMockRecord } from "../test-utils";

const ATTEMPT_ID = "0123456789abcdef0123456789abcdef";

beforeEach(() => {
  global.indexedDB = new IDBFactory();
});

async function migrate(records: object[]) {
  const setup = await runMockMigration((db) => {
    (db as any).createObjectStore(FORM_PROGRESS_STORE, { keyPath: "formId" });
  }, 5);
  setup.close();
  for (const record of records) {
    await writeMockRecord(5, FORM_PROGRESS_STORE, record);
  }
  const db = await runMockMigration(migration, 6);
  const migrated = await db.getAll(FORM_PROGRESS_STORE);
  db.close();
  return migrated;
}

it("returns progress saved mid-download to the review screen", async () => {
  const [saved] = await migrate([
    {
      formId: "ma/court-order",
      machineState: {
        value: "submitting",
        context: { currentStepId: "a", attemptId: ATTEMPT_ID },
      },
      updatedAt: 1000,
    },
  ]);
  expect(saved.machineState.value).toBe("review");
  expect(saved.updatedAt).toBe(1000);
});

it("gives started progress an attempt id and leaves the rest alone", async () => {
  const [started, notStarted, withId] = await migrate([
    {
      formId: "a",
      machineState: { value: "filling", context: { currentStepId: "x" } },
    },
    {
      formId: "b",
      machineState: { value: "title", context: { currentStepId: null } },
    },
    {
      formId: "c",
      machineState: {
        value: "filling",
        context: { currentStepId: "x", attemptId: ATTEMPT_ID },
      },
    },
  ]);
  expect(started.machineState.context.attemptId).toMatch(/^[0-9a-f]{32}$/);
  expect(notStarted.machineState.context.attemptId).toBeNull();
  expect(withId.machineState.context.attemptId).toBe(ATTEMPT_ID);
});

it("leaves records without a saved state unchanged", async () => {
  const record = { formId: "ma/court-order", updatedAt: 1000 };
  expect(await migrate([record])).toEqual([record]);
});

it("does nothing when there's no saved progress", async () => {
  expect(await migrate([])).toEqual([]);
});
