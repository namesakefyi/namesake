import { describe, expect, it } from "vitest";
import { getOrigin, isAllowedOrigin } from "../requestOrigin";

const requestFrom = (origin?: string) =>
  new Request("https://namesake.fyi/api/events", {
    method: "POST",
    headers: origin ? { Origin: origin } : {},
  });

describe("isAllowedOrigin", () => {
  it("allows the production site and local development", () => {
    expect(isAllowedOrigin(requestFrom("https://namesake.fyi"))).toBe(true);
    expect(isAllowedOrigin(requestFrom("http://localhost:4321"))).toBe(true);
  });

  it("rejects other origins and requests without one", () => {
    expect(isAllowedOrigin(requestFrom("https://example.com"))).toBe(false);
    expect(isAllowedOrigin(requestFrom())).toBe(false);
  });
});

describe("getOrigin", () => {
  it("returns an empty string when there's no Origin header", () => {
    expect(getOrigin(requestFrom())).toBe("");
  });
});
