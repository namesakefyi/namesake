import { beforeEach, describe, expect, it } from "vitest";
import { forgetSalts, todaysSalt, utcDay, visitorId } from "../visitor";

// A stand-in for KV holding salts in a Map, recording each write's expiry.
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

beforeEach(forgetSalts);

describe("utcDay", () => {
  it("gives the UTC date", () => {
    expect(utcDay(new Date("2026-11-29T23:30:00Z"))).toBe("2026-11-29");
    expect(utcDay(new Date("2026-11-30T00:00:00-05:00"))).toBe("2026-11-30");
  });
});

describe("todaysSalt", () => {
  it("makes a 32-byte salt on first use and reuses it", async () => {
    const { salts, stored } = fakeSalts();
    const now = new Date("2026-11-29T12:00:00Z");
    const salt = await todaysSalt(salts, now);
    expect(salt).toMatch(/^[0-9a-f]{64}$/);
    expect(await todaysSalt(salts, now)).toBe(salt);
    expect([...stored.keys()]).toEqual(["2026-11-29"]);
  });

  it("expires a salt five minutes after its UTC day ends", async () => {
    const { salts, expirations } = fakeSalts();
    await todaysSalt(salts, new Date("2026-11-29T00:00:01Z"));
    expect(expirations.get("2026-11-29")).toBe(
      Date.parse("2026-11-30T00:05:00Z") / 1000,
    );
  });

  it("uses a salt another isolate already made", async () => {
    const { salts } = fakeSalts(new Map([["2026-11-29", "a".repeat(64)]]));
    expect(await todaysSalt(salts, new Date("2026-11-29T08:00:00Z"))).toBe(
      "a".repeat(64),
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
  const userAgent = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)";

  it("gives 16 hex characters, the same for the same inputs", async () => {
    const id = await visitorId("salt", "203.0.113.7", userAgent);
    expect(id).toMatch(/^[0-9a-f]{16}$/);
    expect(await visitorId("salt", "203.0.113.7", userAgent)).toBe(id);
  });

  it("changes with the salt, the IP and the user agent", async () => {
    const id = await visitorId("salt", "203.0.113.7", userAgent);
    expect(await visitorId("other", "203.0.113.7", userAgent)).not.toBe(id);
    expect(await visitorId("salt", "203.0.113.8", userAgent)).not.toBe(id);
    expect(await visitorId("salt", "203.0.113.7", "curl/8.7.1")).not.toBe(id);
  });
});
