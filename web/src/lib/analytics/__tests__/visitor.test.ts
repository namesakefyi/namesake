import { describe, expect, it } from "vitest";
import { todaysSalt, visitorId } from "../visitor";

// In-memory KV that records each write's expiration.
function fakeSalts(stored = new Map<string, string>()) {
  const expirations = new Map<string, number | undefined>();
  const salts = {
    get: async (key: string) => stored.get(key) ?? null,
    put: async (
      key: string,
      value: string,
      options?: { expiration?: number },
    ) => {
      stored.set(key, value);
      expirations.set(key, options?.expiration);
    },
  } as unknown as KVNamespace;
  return { salts, stored, expirations };
}

describe("todaysSalt", () => {
  it("makes a salt keyed by UTC day, expiring after the day, and reuses it", async () => {
    const { salts, stored, expirations } = fakeSalts();
    const now = new Date("2026-11-29T23:30:00-05:00");
    const salt = await todaysSalt(salts, now);
    expect(salt).toMatch(/^[0-9a-f]{64}$/);
    expect(await todaysSalt(salts, now)).toBe(salt);
    expect([...stored.keys()]).toEqual(["2026-11-30"]);
    expect(expirations.get("2026-11-30")).toBe(
      Date.parse("2026-12-01T00:05:00Z") / 1000,
    );
  });

  it("makes tomorrow's salt during the last UTC hour", async () => {
    const { salts, stored } = fakeSalts();
    await todaysSalt(salts, new Date("2026-11-29T23:10:00Z"));
    expect([...stored.keys()]).toEqual(["2026-11-29", "2026-11-30"]);
    const tomorrow = stored.get("2026-11-30");
    await todaysSalt(salts, new Date("2026-11-29T23:20:00Z"));
    expect(await todaysSalt(salts, new Date("2026-11-30T00:00:00Z"))).toBe(
      tomorrow,
    );
  });

  it("returns its salt when the write fails", async () => {
    const { salts } = fakeSalts();
    salts.put = async () => {
      throw new Error("429");
    };
    expect(await todaysSalt(salts, new Date("2026-11-29T12:00:00Z"))).toMatch(
      /^[0-9a-f]{64}$/,
    );
  });

  it("makes a new salt for a new day", async () => {
    const { salts } = fakeSalts();
    const first = await todaysSalt(salts, new Date("2026-11-29T23:59:59Z"));
    const next = await todaysSalt(salts, new Date("2026-11-30T00:00:00Z"));
    expect(next).not.toBe(first);
  });
});

describe("visitorId", () => {
  it("gives 16 hex characters that depend on the salt", async () => {
    const id = await visitorId("salt", "203.0.113.7", "Mozilla/5.0");
    expect(id).toMatch(/^[0-9a-f]{16}$/);
    expect(await visitorId("salt", "203.0.113.7", "Mozilla/5.0")).toBe(id);
    expect(await visitorId("other", "203.0.113.7", "Mozilla/5.0")).not.toBe(id);
  });
});
