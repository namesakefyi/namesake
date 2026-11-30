// Page view beacon to `/api/view`, loaded on every page by `BaseLayout`.

export const OPT_OUT_KEY = "skip-analytics";
export const OPT_IN_HASH = "track-analytics";
const TRACKED_HOSTS = ["namesake.fyi"];
const PREVIEW_HOST_SUFFIX = ".namesake.workers.dev";

/**
 * Given a hostname, return whether page views there are counted: the live
 * site and its previews.
 *
 * @example
 * isTrackedHost("namesake.fyi")
 * // true
 * isTrackedHost("localhost")
 * // false
 */
export function isTrackedHost(hostname: string): boolean {
  return (
    TRACKED_HOSTS.includes(hostname) || hostname.endsWith(PREVIEW_HOST_SUFFIX)
  );
}

/** Whether this browser opted out with `#skip-analytics` (undone by `#track-analytics`). */
function hasOptedOut(): boolean {
  const remember = (change: () => void) => {
    try {
      change();
    } catch {}
  };
  if (location.hash === `#${OPT_OUT_KEY}`) {
    remember(() => localStorage.setItem(OPT_OUT_KEY, "1"));
    return true;
  }
  if (location.hash === `#${OPT_IN_HASH}`) {
    remember(() => localStorage.removeItem(OPT_OUT_KEY));
    return false;
  }
  try {
    return localStorage.getItem(OPT_OUT_KEY) !== null;
  } catch {
    return false;
  }
}

/**
 * Send this page's view once it's first visible. Skips untracked hosts,
 * frames, automated browsers and opted-out browsers.
 */
export function trackPageView(): void {
  if (!isTrackedHost(location.hostname)) return;
  if (window !== window.parent || navigator.webdriver) return;
  if (hasOptedOut() || !navigator.sendBeacon) return;

  let sent = false;
  const send = () => {
    const prerendering = (document as Document & { prerendering?: boolean })
      .prerendering;
    if (sent || prerendering || document.visibilityState !== "visible") return;
    sent = true;
    navigator.sendBeacon(
      "/api/view",
      JSON.stringify({
        path: location.pathname,
        referrer: document.referrer || undefined,
        width: screen.width || undefined,
      }),
    );
  };
  send();
  if (!sent) {
    document.addEventListener("visibilitychange", send);
    document.addEventListener("prerenderingchange", send);
  }
}
