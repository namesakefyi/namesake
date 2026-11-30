// Coarse traits of a browser from its user agent, for page view analytics.
// Only these labels are stored, never the user agent itself.

export type Device = "desktop" | "mobile" | "tablet";
export type OperatingSystem =
  | "iOS"
  | "Android"
  | "ChromeOS"
  | "macOS"
  | "Windows"
  | "Linux"
  | "Other";
export type Engine = "Chrome" | "Safari" | "Firefox" | "Other";

/**
 * Given a user agent, return whether it's a desktop, mobile, or tablet
 * browser. Android tablets leave "Mobile" out of their user agent.
 *
 * @example
 * deviceOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) …")
 * // "mobile"
 */
export function deviceOf(userAgent: string): Device {
  if (/iPad|Tablet|Android(?!.*Mobile)/.test(userAgent)) return "tablet";
  if (/Mobi/.test(userAgent)) return "mobile";
  return "desktop";
}

/**
 * Given a user agent, return its operating system's family.
 *
 * @example
 * operatingSystemOf("Mozilla/5.0 (Windows NT 10.0; Win64; x64) …")
 * // "Windows"
 */
export function operatingSystemOf(userAgent: string): OperatingSystem {
  if (/iPhone|iPad|iPod/.test(userAgent)) return "iOS";
  if (/Android/.test(userAgent)) return "Android";
  if (/CrOS/.test(userAgent)) return "ChromeOS";
  if (/Macintosh|Mac OS X/.test(userAgent)) return "macOS";
  if (/Windows/.test(userAgent)) return "Windows";
  if (/Linux/.test(userAgent)) return "Linux";
  return "Other";
}

/**
 * Given a user agent, return its browser engine, named for the browser that
 * leads it: Chrome for every Chromium browser (Edge, Samsung Internet,
 * Brave…), Safari for WebKit, Firefox for Gecko. It reads the engine's own
 * marker rather than the platform, so iOS browsers that use WebKit (Chrome
 * and Firefox there send `CriOS` and `FxiOS`) count as Safari, and any that
 * ship their own engine count as that engine.
 *
 * @example
 * engineOf("… AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0")
 * // "Chrome"
 */
export function engineOf(userAgent: string): Engine {
  if (/Firefox\//.test(userAgent)) return "Firefox";
  if (/Chrome\/|Chromium\//.test(userAgent)) return "Chrome";
  if (/AppleWebKit\//.test(userAgent)) return "Safari";
  return "Other";
}
