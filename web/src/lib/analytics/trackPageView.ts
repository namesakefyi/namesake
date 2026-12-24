// Page view beacon to `/api/view`, loaded on every page by `BaseLayout`.

export const OPT_OUT_KEY = "skip-analytics";

/** Whether this browser opted out with `#skip-analytics`. */
function hasOptedOut(): boolean {
  const optingOut = location.hash === `#${OPT_OUT_KEY}`;
  try {
    if (optingOut) localStorage.setItem(OPT_OUT_KEY, "1");
    return optingOut || localStorage.getItem(OPT_OUT_KEY) !== null;
  } catch {
    return optingOut;
  }
}

/**
 * Send this page's view once it's first visible. Skips frames, automated
 * browsers and opted-out browsers.
 */
export function trackPageView(): void {
  if (window !== window.parent || navigator.webdriver) return;
  if (hasOptedOut() || !navigator.sendBeacon) return;

  let sent = false;
  const send = () => {
    const prerendering = (document as Document & { prerendering?: boolean })
      .prerendering;
    if (sent || prerendering || document.visibilityState !== "visible") return;
    sent = true;
    const query = new URLSearchParams(location.search);
    navigator.sendBeacon(
      "/api/view",
      JSON.stringify({
        path: location.pathname,
        referrer: document.referrer || undefined,
        width: screen.width || undefined,
        language:
          navigator.language?.split(/[-_]/)[0].toLowerCase() || undefined,
        source: query.get("utm_source")?.toLowerCase() || undefined,
        campaign: query.get("utm_campaign")?.toLowerCase() || undefined,
        installed:
          window.matchMedia?.("(display-mode: standalone)").matches ||
          undefined,
        notFound: document.querySelector("[data-not-found]") ? true : undefined,
      }),
    );
  };
  send();
  document.addEventListener("visibilitychange", send);
  document.addEventListener("prerenderingchange", send);
}
