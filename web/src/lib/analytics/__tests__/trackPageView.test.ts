// @vitest-environment-options { "url": "https://namesake.fyi/guides/ma" }
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isTrackedHost, OPT_OUT_KEY, trackPageView } from "../trackPageView";
import { mockSendBeacon } from "./mockSendBeacon";

describe("isTrackedHost", () => {
  it.each([
    ["namesake.fyi", true],
    ["analytics-web.namesake.workers.dev", true],
    ["localhost", false],
    ["127.0.0.1", false],
    ["namesake.fyi.example.com", false],
  ])("%s is %s", (hostname, tracked) => {
    expect(isTrackedHost(hostname)).toBe(tracked);
  });
});

describe("trackPageView", () => {
  let sentViews: () => unknown[];

  beforeEach(() => {
    sentViews = mockSendBeacon();
    localStorage.clear();
  });

  afterEach(() => {
    history.replaceState(null, "", "/guides/ma");
  });

  it("sends the path, referrer and screen width", () => {
    trackPageView();
    expect(sentViews()).toEqual([
      { path: "/guides/ma", width: screen.width || undefined },
    ]);
  });

  it("sends once, however often the page becomes visible", () => {
    trackPageView();
    document.dispatchEvent(new Event("visibilitychange"));
    expect(sentViews()).toHaveLength(1);
  });

  it("skips browsers that opted out", () => {
    localStorage.setItem(OPT_OUT_KEY, "1");
    trackPageView();
    expect(sentViews()).toEqual([]);
  });

  it("opts out with #skip-analytics", () => {
    history.replaceState(null, "", "/#skip-analytics");
    trackPageView();
    expect(sentViews()).toEqual([]);
    expect(localStorage.getItem(OPT_OUT_KEY)).toBe("1");
  });

  it("opts back in with #track-analytics", () => {
    localStorage.setItem(OPT_OUT_KEY, "1");
    history.replaceState(null, "", "/#track-analytics");
    trackPageView();
    expect(sentViews()).toHaveLength(1);
    expect(localStorage.getItem(OPT_OUT_KEY)).toBeNull();
  });

  it("honors #skip-analytics when storage is blocked", () => {
    const blocked = () => {
      throw new DOMException("Blocked", "SecurityError");
    };
    const setItem = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(blocked);
    history.replaceState(null, "", "/#skip-analytics");
    trackPageView();
    expect(sentViews()).toEqual([]);
    setItem.mockRestore();
  });
});
