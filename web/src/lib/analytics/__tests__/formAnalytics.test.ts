import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Actor, createActor } from "xstate";
import type { Step } from "#constants/forms";
import {
  createFormMachine,
  type FormMachine,
  type FormMachineEvent,
} from "#lib/forms/createFormMachine";
import {
  createFormTracker,
  getAttemptSummary,
  trackBlankDownload,
  trackStepsLoadFailed,
} from "../formAnalytics";

const steps = [
  { id: "first", title: "First", questions: [] },
  { id: "second", title: "Second", questions: [] },
] as Step[];

let now = 0;
let visibility: DocumentVisibilityState = "visible";
const sendBeacon = vi.fn((_url: string, _body: string) => true);

const sentEvents = () =>
  sendBeacon.mock.calls.map(([, body]) => JSON.parse(body));

const stepChanges = () =>
  sentEvents().filter((event) => event.event === "step_changed");

function setVisibility(state: DocumentVisibilityState) {
  visibility = state;
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  now = 0;
  visibility = "visible";
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.spyOn(document, "visibilityState", "get").mockImplementation(
    () => visibility,
  );
  Object.defineProperty(navigator, "sendBeacon", {
    value: sendBeacon,
    configurable: true,
  });
});

const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  vi.restoreAllMocks();
});

/** Runs a real form machine with the tracker's actions provided. */
function startForm({
  formId = "ma/court-order",
  snapshot,
}: {
  formId?: string;
  snapshot?: ReturnType<Actor<FormMachine>["getPersistedSnapshot"]>;
} = {}) {
  const tracker = createFormTracker({ formId, steps, placement: "form_page" });
  const machine = createFormMachine({ id: formId, steps }).provide({
    actions: tracker.actions,
  });
  const actor = createActor(machine, snapshot ? { snapshot } : {});
  actor.start();
  tracker.onStart(actor.getSnapshot());
  const disconnect = tracker.connect();
  cleanups.push(() => {
    disconnect();
    actor.stop();
  });
  const send = (...events: FormMachineEvent[]) => {
    for (const event of events) actor.send(event);
  };
  return { tracker, actor, send, disconnect };
}

/** A persisted snapshot of a form left at a given point. */
function savedProgress(...events: FormMachineEvent[]) {
  const actor = createActor(createFormMachine({ id: "ma/court-order", steps }));
  actor.start();
  for (const event of events) actor.send(event);
  const snapshot = actor.getPersistedSnapshot();
  const { attemptId } = actor.getSnapshot().context;
  actor.stop();
  return { snapshot, attemptId };
}

describe("createFormTracker", () => {
  it("sends the start, each step, the review screen, and the download", () => {
    const { actor, send } = startForm();
    send({ type: "START" });
    now = 5000;
    send({ type: "GOTO_STEP", stepId: "second" });
    now = 8000;
    send({ type: "GOTO_REVIEW" });
    now = 9000;
    send({ type: "DOWNLOAD" });
    now = 9500;
    send({ type: "DOWNLOAD_DONE" });

    const attemptId = actor.getSnapshot().context.attemptId;
    expect(attemptId).toMatch(/^[0-9a-f]{32}$/);
    expect(sentEvents()).toEqual([
      {
        form_id: "ma/court-order",
        placement: "form_page",
        attempt_id: attemptId,
        event: "form_started",
      },
      expect.objectContaining({
        event: "step_changed",
        attempt_id: attemptId,
        step_id: "first",
        to_step_id: "second",
        ms_active_on_step: 5000,
      }),
      expect.objectContaining({
        event: "step_changed",
        step_id: "second",
        to_step_id: "review",
        ms_active_on_step: 3000,
      }),
      expect.objectContaining({
        event: "step_changed",
        step_id: "review",
        to_step_id: "complete",
        ms_active_on_step: 1500,
      }),
      expect.objectContaining({ event: "form_downloaded" }),
    ]);
  });

  it("doesn't count time while the tab is hidden", () => {
    const { send } = startForm();
    send({ type: "START" });
    now = 1000;
    setVisibility("hidden");
    now = 60_000;
    setVisibility("visible");
    now = 61_000;
    send({ type: "GOTO_STEP", stepId: "second" });

    expect(stepChanges()[0]).toMatchObject({ ms_active_on_step: 2000 });
  });

  it("reports both ends of each step change, including screens", () => {
    const { send } = startForm();
    send(
      { type: "START" },
      { type: "GOTO_STEP", stepId: "second" },
      { type: "GOTO_STEP", stepId: "first" },
      { type: "GOTO_TITLE" },
      { type: "START" },
      { type: "GOTO_REVIEW" },
      { type: "EDIT_STEP", stepId: "second" },
      { type: "SAVE_EDIT" },
      { type: "GOTO_STEP", stepId: "second" },
    );

    expect(
      stepChanges().map((event) => [event.step_id, event.to_step_id]),
    ).toEqual([
      ["first", "second"],
      ["second", "first"],
      ["first", "title"],
      ["first", "review"],
      ["review", "second"],
      ["second", "review"],
      ["review", "second"],
    ]);
    expect(
      sentEvents().filter((event) => event.event === "form_started"),
    ).toHaveLength(1);
  });

  it("continues restored progress without starting the attempt again", () => {
    const { snapshot, attemptId } = savedProgress(
      { type: "START" },
      { type: "GOTO_REVIEW" },
    );
    const { send } = startForm({ snapshot });
    now = 2000;
    send({ type: "DOWNLOAD" }, { type: "DOWNLOAD_DONE" });

    expect(sentEvents()).toEqual([
      expect.objectContaining({
        event: "step_changed",
        attempt_id: attemptId,
        step_id: "review",
        to_step_id: "complete",
        ms_active_on_step: 2000,
      }),
      expect.objectContaining({ event: "form_downloaded" }),
    ]);
  });

  it("keeps timing the review screen through a failed download", () => {
    const { snapshot } = savedProgress(
      { type: "START" },
      { type: "GOTO_REVIEW" },
    );
    const { send } = startForm({ snapshot });
    now = 1000;
    send({ type: "DOWNLOAD" }, { type: "DOWNLOAD_ERROR" });
    now = 3000;
    send({ type: "DOWNLOAD" }, { type: "DOWNLOAD_DONE" });

    expect(sentEvents()).toEqual([
      expect.objectContaining({
        event: "error_occurred",
        error_type: "download_failed",
        step_id: "review",
      }),
      expect.objectContaining({
        step_id: "review",
        ms_active_on_step: 3000,
      }),
      expect.objectContaining({ event: "form_downloaded" }),
    ]);
  });

  it("sends the time so far when the page closes, and only counts it once", () => {
    const { actor, send } = startForm();
    send({ type: "START" }, { type: "GOTO_STEP", stepId: "second" });
    now = 4000;
    window.dispatchEvent(new Event("pagehide"));
    now = 5000;
    send({ type: "GOTO_REVIEW" });

    expect(sentEvents().slice(-2)).toEqual([
      expect.objectContaining({
        event: "page_closed",
        attempt_id: actor.getSnapshot().context.attemptId,
        step_id: "second",
        ms_active_on_step: 4000,
      }),
      expect.objectContaining({
        step_id: "second",
        ms_active_on_step: 1000,
      }),
    ]);
  });

  it("doesn't report closing the page on the title or complete screens, or once disconnected", () => {
    const { send, disconnect } = startForm();
    window.dispatchEvent(new Event("pagehide"));
    send(
      { type: "START" },
      { type: "GOTO_REVIEW" },
      { type: "DOWNLOAD" },
      { type: "DOWNLOAD_DONE" },
    );
    window.dispatchEvent(new Event("pagehide"));
    disconnect();
    window.dispatchEvent(new Event("pagehide"));

    expect(sentEvents().map((event) => event.event)).not.toContain(
      "page_closed",
    );
  });

  it("summarizes the attempt for feedback", () => {
    const { send } = startForm({ formId: "ri/court-order" });
    send({ type: "START" });
    now = 2000;
    send({ type: "GOTO_STEP", stepId: "second" });
    now = 9000;
    send({ type: "GOTO_STEP", stepId: "first" });

    expect(getAttemptSummary("ri/court-order")).toEqual({
      active_ms: 9000,
      slowest_step_id: "second",
      slowest_step_ms: 7000,
      back_count: 1,
    });
  });
});

describe("trackError", () => {
  it("sends the error with the attempt and current step", () => {
    const { actor, tracker, send } = startForm();
    send({ type: "START" }, { type: "GOTO_STEP", stepId: "second" });
    tracker.trackError("validation", "newFirstName");

    expect(sentEvents().at(-1)).toEqual(
      expect.objectContaining({
        event: "error_occurred",
        attempt_id: actor.getSnapshot().context.attemptId,
        error_type: "validation",
        step_id: "second",
        field_name: "newFirstName",
      }),
    );
  });
});

describe("trackStepsLoadFailed", () => {
  it("sends an error without an attempt", () => {
    trackStepsLoadFailed("ma/court-order", "form_page");
    expect(sentEvents()).toEqual([
      {
        event: "error_occurred",
        form_id: "ma/court-order",
        placement: "form_page",
        error_type: "steps_load_failed",
      },
    ]);
  });
});

describe("trackBlankDownload", () => {
  it("sends a blank download event", () => {
    trackBlankDownload("ma/court-order", "guide");
    expect(sentEvents()).toEqual([
      {
        event: "blank_downloaded",
        form_id: "ma/court-order",
        placement: "guide",
      },
    ]);
  });
});
