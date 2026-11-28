import { describe, expect, it } from "vitest";
import { FormAttemptSummarySchema, FormEventSchema } from "../formEventSchema";

const base = { form_id: "ma/court-order", placement: "form_page" };

describe("FormEventSchema", () => {
  it("accepts a step event", () => {
    const event = {
      ...base,
      event: "step_changed",
      step_id: "new-name",
      to_step_id: "current-name",
      ms_active_on_step: 4200,
    };
    expect(FormEventSchema.parse(event)).toEqual(event);
  });

  it("rejects unknown forms", () => {
    expect(
      FormEventSchema.safeParse({
        ...base,
        form_id: "nowhere",
        event: "form_started",
      }).success,
    ).toBe(false);
  });

  it("rejects step ids that aren't slugs", () => {
    expect(
      FormEventSchema.safeParse({
        ...base,
        event: "step_changed",
        step_id: "<b>hi</b>",
      }).success,
    ).toBe(false);
  });

  it("drops fields it doesn't know", () => {
    expect(
      FormEventSchema.parse({ ...base, event: "form_started", name: "Ky" }),
    ).not.toHaveProperty("name");
  });
});

describe("FormAttemptSummarySchema", () => {
  it("rejects negative durations", () => {
    expect(
      FormAttemptSummarySchema.safeParse({ active_ms: -1, back_count: 0 })
        .success,
    ).toBe(false);
  });
});
