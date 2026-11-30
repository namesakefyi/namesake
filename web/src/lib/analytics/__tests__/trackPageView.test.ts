// @vitest-environment-options { "url": "https://namesake.fyi/guides/ma" }
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OPT_OUT_KEY, trackPageView } from "../trackPageView";
import { mockSendBeacon } from "./mockSendBeacon";

describe("trackPageView", () => {
  let sentViews: () => unknown[];

  beforeEach(() => {
    sentViews = mockSendBeacon();
    localStorage.clear();
  });

  afterEach(() => {
    history.replaceState(null, "", "/guides/ma");
  });

  it("sends the path, screen width and language", () => {
    trackPageView();
    expect(sentViews()).toEqual([
      { path: "/guides/ma", width: screen.width || undefined, language: "en" },
    ]);
  });

  it("sends the campaign and whether the page is not found", () => {
    history.replaceState(
      null,
      "",
      "/guides/ma?utm_source=Newsletter&utm_campaign=june",
    );
    document.body.innerHTML = "<div data-not-found></div>";
    trackPageView();
    document.body.innerHTML = "";
    expect(sentViews()).toEqual([
      expect.objectContaining({
        source: "newsletter",
        campaign: "june",
        notFound: true,
      }),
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
