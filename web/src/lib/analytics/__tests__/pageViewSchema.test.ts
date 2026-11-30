import { describe, expect, it } from "vitest";
import { PageViewSchema, referrerHost } from "../pageViewSchema";

describe("PageViewSchema", () => {
  it("accepts a path with a referrer and screen width", () => {
    const view = {
      path: "/guides/ma",
      referrer: "https://bsky.app/",
      width: 390,
    };
    expect(PageViewSchema.parse(view)).toEqual(view);
  });

  it.each([
    ["/forms/", "/forms"],
    ["/guides/ma//", "/guides/ma"],
    ["/", "/"],
  ])("gives %s as %s", (path, normalized) => {
    expect(PageViewSchema.parse({ path }).path).toBe(normalized);
  });

  it("accepts a path alone", () => {
    expect(PageViewSchema.safeParse({ path: "/" }).success).toBe(true);
  });

  it.each([
    ["no path", {}],
    ["a relative path", { path: "guides" }],
    ["a query string", { path: "/guides?q=1" }],
    ["a fragment", { path: "/guides#faq" }],
    ["a long path", { path: `/${"a".repeat(300)}` }],
    ["a fractional width", { path: "/", width: 390.5 }],
    ["a zero width", { path: "/", width: 0 }],
    ["a huge width", { path: "/", width: 20_000 }],
  ])("rejects %s", (_, view) => {
    expect(PageViewSchema.safeParse(view).success).toBe(false);
  });
});

describe("referrerHost", () => {
  it.each([
    ["https://bsky.app/profile/namesake.fyi", "bsky.app"],
    ["https://www.google.com/", "google.com"],
    ["https://l.facebook.com/l.php?u=x", "facebook.com"],
    ["https://lm.facebook.com/", "facebook.com"],
    ["https://m.facebook.com/", "facebook.com"],
    ["https://go.bsky.app/redirect", "bsky.app"],
    ["https://WWW.Example.COM/", "example.com"],
    ["https://namesake.fyi/guides", "namesake.fyi"],
    ["https://m.co/", "m.co"],
  ])("gives %s as %s", (referrer, host) => {
    expect(referrerHost(referrer)).toBe(host);
  });

  it("gives null without a referrer", () => {
    expect(referrerHost(undefined)).toBeNull();
    expect(referrerHost("")).toBeNull();
    expect(referrerHost("not a url")).toBeNull();
  });
});
