import { describe, expect, it } from "vitest";
import { createActor } from "xstate";
import { createFormMachine, getPhase } from "../createFormMachine";
import { makeStep } from "./testHelpers";

describe("createFormMachine", () => {
  describe("linear flow", () => {
    const flow = [makeStep("a"), makeStep("b"), makeStep("c")];
    const machine = createFormMachine({ id: "test-linear", steps: flow });

    it("starts in title state", () => {
      const actor = createActor(machine);
      actor.start();
      expect(actor.getSnapshot().matches("title")).toBe(true);
      actor.stop();
    });

    it("START transitions to filling and sets currentStepId", () => {
      const actor = createActor(machine);
      actor.start();
      actor.send({ type: "START" });
      expect(actor.getSnapshot().matches("filling")).toBe(true);
      expect(actor.getSnapshot().context.currentStepId).toBe("a");
      actor.stop();
    });

    it("START gives the attempt an id and keeps it when starting again", () => {
      const actor = createActor(machine);
      actor.start();
      expect(actor.getSnapshot().context.attemptId).toBeNull();
      actor.send({ type: "START" });
      const { attemptId } = actor.getSnapshot().context;
      expect(attemptId).toMatch(/^[0-9a-f]{32}$/);
      actor.send({ type: "GOTO_TITLE" });
      actor.send({ type: "START" });
      expect(actor.getSnapshot().context.attemptId).toBe(attemptId);
      actor.stop();
    });

    it("GOTO_STEP navigates between steps", () => {
      const actor = createActor(machine);
      actor.start();
      actor.send({ type: "START" });
      actor.send({ type: "GOTO_STEP", stepId: "b" });
      expect(actor.getSnapshot().context.currentStepId).toBe("b");
      actor.send({ type: "GOTO_STEP", stepId: "c" });
      expect(actor.getSnapshot().context.currentStepId).toBe("c");
      actor.stop();
    });

    it("GOTO_REVIEW transitions to review", () => {
      const actor = createActor(machine);
      actor.start();
      actor.send({ type: "START" });
      actor.send({ type: "GOTO_REVIEW" });
      expect(actor.getSnapshot().matches("review")).toBe(true);
      actor.stop();
    });

    it("GOTO_TITLE transitions back to title", () => {
      const actor = createActor(machine);
      actor.start();
      actor.send({ type: "START" });
      actor.send({ type: "GOTO_TITLE" });
      expect(actor.getSnapshot().matches("title")).toBe(true);
      actor.stop();
    });
  });

  describe("review-edit flow", () => {
    const flow = [makeStep("a"), makeStep("b")];
    const machine = createFormMachine({ id: "test-review", steps: flow });

    it("EDIT_STEP from review transitions to editing with stepId in context", () => {
      const actor = createActor(machine);
      actor.start();
      actor.send({ type: "START" });
      actor.send({ type: "GOTO_REVIEW" });
      actor.send({ type: "EDIT_STEP", stepId: "a" });
      expect(actor.getSnapshot().matches("editing")).toBe(true);
      expect(actor.getSnapshot().context.editingStepId).toBe("a");
      actor.stop();
    });

    it("SAVE_EDIT from editing returns to review and clears editingStepId", () => {
      const actor = createActor(machine);
      actor.start();
      actor.send({ type: "START" });
      actor.send({ type: "GOTO_REVIEW" });
      actor.send({ type: "EDIT_STEP", stepId: "b" });
      actor.send({ type: "SAVE_EDIT" });
      expect(actor.getSnapshot().matches("review")).toBe(true);
      expect(actor.getSnapshot().context.editingStepId).toBeNull();
      actor.stop();
    });

    it("GOTO_STEP from review transitions to filling", () => {
      const actor = createActor(machine);
      actor.start();
      actor.send({ type: "START" });
      actor.send({ type: "GOTO_REVIEW" });
      actor.send({ type: "GOTO_STEP", stepId: "b" });
      expect(actor.getSnapshot().matches("filling")).toBe(true);
      expect(actor.getSnapshot().context.currentStepId).toBe("b");
      actor.stop();
    });
  });

  describe("submission flow", () => {
    const flow = [makeStep("a")];
    const machine = createFormMachine({ id: "test-submit", steps: flow });

    it("DOWNLOAD from review transitions to downloading", () => {
      const actor = createActor(machine);
      actor.start();
      actor.send({ type: "START" });
      actor.send({ type: "GOTO_REVIEW" });
      actor.send({ type: "DOWNLOAD" });
      expect(actor.getSnapshot().matches("downloading")).toBe(true);
      actor.stop();
    });

    it("DOWNLOAD_DONE transitions to complete", () => {
      const actor = createActor(machine);
      actor.start();
      actor.send({ type: "START" });
      actor.send({ type: "GOTO_REVIEW" });
      actor.send({ type: "DOWNLOAD" });
      actor.send({ type: "DOWNLOAD_DONE" });
      expect(actor.getSnapshot().matches("complete")).toBe(true);
      actor.stop();
    });

    it("DOWNLOAD_ERROR returns to review", () => {
      const actor = createActor(machine);
      actor.start();
      actor.send({ type: "START" });
      actor.send({ type: "GOTO_REVIEW" });
      actor.send({ type: "DOWNLOAD" });
      actor.send({ type: "DOWNLOAD_ERROR" });
      expect(actor.getSnapshot().matches("review")).toBe(true);
      actor.stop();
    });
  });
});

describe("getPhase", () => {
  it("returns the state name for simple string states", () => {
    expect(getPhase("title")).toBe("title");
    expect(getPhase("review")).toBe("review");
    expect(getPhase("filling")).toBe("filling");
    expect(getPhase("complete")).toBe("complete");
  });

  it("returns the top-level key for compound state objects", () => {
    expect(getPhase({ filling: "some-step" })).toBe("filling");
    expect(getPhase({ review: {} })).toBe("review");
  });

  it("defaults to 'title' for unexpected values", () => {
    expect(getPhase(null)).toBe("title");
    expect(getPhase(undefined)).toBe("title");
    expect(getPhase(42)).toBe("title");
  });
});

describe("analytics coverage", () => {
  const SILENT_TRANSITIONS = new Set(["review.DOWNLOAD"]);

  it("reports analytics from every transition, unless it's listed as silent", () => {
    const machine = createFormMachine({
      id: "coverage",
      steps: [makeStep("a"), makeStep("b")],
    });
    const unreported: string[] = [];

    for (const [stateKey, stateNode] of Object.entries(machine.root.states)) {
      for (const [eventType, transitions] of stateNode.transitions) {
        const name = `${stateKey}.${eventType}`;
        const reports = transitions.some((transition) =>
          transition.actions.some((action) =>
            String((action as { type?: unknown }).type).startsWith("report"),
          ),
        );
        if (reports === SILENT_TRANSITIONS.has(name)) unreported.push(name);
      }
    }

    expect(unreported).toEqual([]);
  });
});

describe("getPhase renamed phases", () => {
  it("reads progress saved as submitting as the review screen", () => {
    expect(getPhase("submitting")).toBe("review");
  });
});
