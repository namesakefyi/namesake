// Sends one page view to `/api/view` once the page is actually seen. Loaded
// on every page by `BaseLayout`.

export const OPT_OUT_KEY = "skip-analytics";
export const OPT_IN_HASH = "track-analytics";
const TRACKED_HOSTS = ["namesake.fyi"];
const PREVIEW_HOST_SUFFIX = ".namesake.workers.dev";

/**
 * Given a hostname, return whether page views there are counted: the live
 * site and its previews (which write to the preview database), not local
 * development.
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

/**
 * Whether this browser opted out (for the team): `#skip-analytics` opts out
 * and `#track-analytics` opts back in. The choice is remembered where storage
 * works; the hash is honored on its page either way.
 */
function hasOptedOut(): boolean {
  const remember = (change: () => void) => {
    try {
      change();
    } catch {
      // Storage is blocked; the hash still applies to this page.
    }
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
 * Send this page's view, once, when it's visible: not while it's prerendered
 * or in a background tab. Skips other hosts, frames, automated browsers and
 * browsers that opted out.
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
