import { describe, expect, it } from "vitest";
import { deviceOf, engineOf, operatingSystemOf } from "../userAgent";

// Real user agents: [name, user agent, device, OS, engine].
const USER_AGENTS = [
  [
    "Chrome on Windows",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "desktop",
    "Windows",
    "Chrome",
  ],
  [
    "Edge on Windows",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
    "desktop",
    "Windows",
    "Chrome",
  ],
  [
    "Safari on macOS",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
    "desktop",
    "macOS",
    "Safari",
  ],
  [
    "Firefox on macOS",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0",
    "desktop",
    "macOS",
    "Firefox",
  ],
  [
    "Firefox on Linux",
    "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
    "desktop",
    "Linux",
    "Firefox",
  ],
  [
    "Chrome on ChromeOS",
    "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "desktop",
    "ChromeOS",
    "Chrome",
  ],
  [
    "Safari on iPhone",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
    "mobile",
    "iOS",
    "Safari",
  ],
  [
    "Chrome on iPhone",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
    "mobile",
    "iOS",
    "Safari",
  ],
  [
    "Firefox on iPhone",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/133.0 Mobile/15E148 Safari/605.1.15",
    "mobile",
    "iOS",
    "Safari",
  ],
  [
    "Instagram on iPhone",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 357.0.0.25.101 (iPhone15,2; iOS 18_1; en_US; en; scale=3.00; 1179x2556; 660000000)",
    "mobile",
    "iOS",
    "Safari",
  ],
  [
    "Safari on iPad",
    "Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
    "tablet",
    "iOS",
    "Safari",
  ],
  [
    "Chrome on Android phone",
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
    "mobile",
    "Android",
    "Chrome",
  ],
  [
    "Samsung Internet on Android phone",
    "Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36",
    "mobile",
    "Android",
    "Chrome",
  ],
  [
    "Chrome on Android tablet",
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "tablet",
    "Android",
    "Chrome",
  ],
  [
    "Firefox on Android phone",
    "Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0",
    "mobile",
    "Android",
    "Firefox",
  ],
] as const;

describe.each(USER_AGENTS)("%s", (_, userAgent, device, os, engine) => {
  it(`is a ${device}`, () => expect(deviceOf(userAgent)).toBe(device));
  it(`runs ${os}`, () => expect(operatingSystemOf(userAgent)).toBe(os));
  it(`uses ${engine}'s engine`, () => expect(engineOf(userAgent)).toBe(engine));
});

describe("unknown user agents", () => {
  it("fall back to desktop, Other and Other", () => {
    expect(deviceOf("curl/8.7.1")).toBe("desktop");
    expect(operatingSystemOf("curl/8.7.1")).toBe("Other");
    expect(engineOf("curl/8.7.1")).toBe("Other");
  });
});
