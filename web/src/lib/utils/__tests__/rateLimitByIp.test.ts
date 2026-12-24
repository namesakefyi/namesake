import { describe, expect, it, vi } from "vitest";
import { isRateLimited } from "../rateLimitByIp";

const makeLimiter = (success: boolean) => ({
  limit: vi.fn().mockResolvedValue({ success }),
});

const requestFrom = (ip?: string) =>
  new Request("https://namesake.fyi/api/feedback", {
    method: "POST",
    headers: ip ? { "CF-Connecting-IP": ip } : {},
  });

describe("isRateLimited", () => {
  it("returns false while the IP is under the limit", async () => {
    const limiter = makeLimiter(true);
    expect(await isRateLimited(limiter, requestFrom("1.2.3.4"))).toBe(false);
    expect(limiter.limit).toHaveBeenCalledWith({ key: "1.2.3.4" });
  });

  it("returns true once the IP goes over the limit", async () => {
    expect(
      await isRateLimited(makeLimiter(false), requestFrom("1.2.3.4")),
    ).toBe(true);
  });

  it("doesn't limit requests without an IP", async () => {
    const limiter = makeLimiter(false);
    expect(await isRateLimited(limiter, requestFrom())).toBe(false);
    expect(limiter.limit).not.toHaveBeenCalled();
  });
});
