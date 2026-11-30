import { z } from "astro/zod";

/** Subdomains dropped from referrer hosts, so a site counts as one referrer. */
export const IGNORED_REFERRER_SUBDOMAINS = ["www", "m", "l", "lm", "go"];
const IGNORED_SUBDOMAIN_PATTERN = new RegExp(
  `^(?:${IGNORED_REFERRER_SUBDOMAINS.join("|")})\\.(?=[^.]+\\.[^.]+)`,
);

/**
 * What the page view script sends to `/api/view`. A malformed optional field
 * is dropped rather than rejecting the view.
 */
export const PageViewSchema = z.object({
  // Without a query string or fragment; a trailing slash is dropped.
  path: z
    .string()
    .regex(/^\/[^?#]*$/)
    .transform((path) => path.slice(0, 300).replace(/(?<=.)\/+$/, "")),
  referrer: z.string().max(2000).optional().catch(undefined),
  width: z.number().int().min(1).max(10_000).optional().catch(undefined),
  // Primary language subtag, such as "es".
  language: z
    .string()
    .regex(/^[a-z]{2,3}$/)
    .optional()
    .catch(undefined),
  source: z.string().max(100).optional().catch(undefined),
  campaign: z.string().max(100).optional().catch(undefined),
  installed: z.boolean().optional().catch(undefined),
  notFound: z.boolean().optional().catch(undefined),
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
  const host = URL.parse(referrer ?? "")?.hostname.toLowerCase();
  return host?.replace(IGNORED_SUBDOMAIN_PATTERN, "") || null;
}
