import { z } from "astro/zod";

export const PATH_MAX_LENGTH = 300;
export const REFERRER_MAX_LENGTH = 2000;
export const SCREEN_WIDTH_MAX = 10_000;

/** Subdomains dropped from referrer hosts, so a site counts as one referrer. */
export const IGNORED_REFERRER_SUBDOMAINS = ["www", "m", "l", "lm", "go"];
const IGNORED_SUBDOMAIN_PATTERN = new RegExp(
  `^(?:${IGNORED_REFERRER_SUBDOMAINS.join("|")})\\.(?=[^.]+\\.[^.]+)`,
);

/** What the page view script sends to `/api/view`. */
export const PageViewSchema = z.object({
  // Without a query string or fragment; a trailing slash is dropped.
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
 * Given a referrer URL, return its host without an ignored subdomain, or
 * null without a valid URL.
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
  return host.replace(IGNORED_SUBDOMAIN_PATTERN, "") || null;
}
