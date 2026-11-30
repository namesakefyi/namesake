// Coarse browser labels parsed from a user agent, stored with page views.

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
 * Given a user agent, return its device type. Android tablets omit "Mobile".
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
 * Given a user agent, return its browser engine, named for its lead browser:
 * Chrome for Chromium, Safari for WebKit (including Chrome and Firefox on
 * iOS), Firefox for Gecko.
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
