import { z } from "astro/zod";

export const PATH_MAX_LENGTH = 300;
export const REFERRER_MAX_LENGTH = 2000;
export const SCREEN_WIDTH_MAX = 10_000;

/** What the page view script sends to `/api/view`. */
export const PageViewSchema = z.object({
  // A path alone: no query string or fragment. A trailing slash is dropped,
  // since `/forms/` and `/forms` are the same page.
  path: z
    .string()
    .max(PATH_MAX_LENGTH)
    .regex(/^\/[^?#]*$/)
    .transform((path) => path.replace(/(?<=.)\/+$/, "")),
  referrer: z.string().max(REFERRER_MAX_LENGTH).optional(),
  width: z.number().int().min(1).max(SCREEN_WIDTH_MAX).optional(),
});

export type PageView = z.output<typeof PageViewSchema>;

/**
 * Given a referrer URL, return its host, without a `www.`, `m.`, `l.`, `lm.`
 * or `go.` subdomain when a domain remains, so a site's web, mobile and
 * link-redirect hosts count as one referrer. Return null without one.
 *
 * @example
 * referrerHost("https://l.facebook.com/l.php?u=…")
 * // "facebook.com"
 * referrerHost("")
 * // null
 */
export function referrerHost(referrer: string | undefined): string | null {
  if (!referrer || !URL.canParse(referrer)) return null;
  const host = new URL(referrer).hostname.toLowerCase();
  return host.replace(/^(?:www|m|l|lm|go)\.(?=[^.]+\.[^.]+)/, "") || null;
}
