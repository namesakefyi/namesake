import { describe, expect, it } from "vitest";
import { formatDuration } from "../formatDuration";

describe("formatDuration", () => {
  it("shows hours, minutes, and seconds", () => {
    expect(formatDuration(3_725_000)).toBe("1h 2m 5s");
  });

  it("leaves out units that are zero", () => {
    expect(formatDuration(200_000)).toBe("3m 20s");
    expect(formatDuration(3_600_000)).toBe("1h");
    expect(formatDuration(3_605_000)).toBe("1h 5s");
    expect(formatDuration(45_000)).toBe("45s");
  });

  it("rounds to the nearest second", () => {
    expect(formatDuration(59_600)).toBe("1m");
    expect(formatDuration(1_400)).toBe("1s");
  });

  it("shows 0s for durations under half a second or below zero", () => {
    expect(formatDuration(400)).toBe("0s");
    expect(formatDuration(-5_000)).toBe("0s");
  });
});
