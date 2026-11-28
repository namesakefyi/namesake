export const PRODUCTION_ORIGIN = "https://namesake.fyi";

const ALLOWED_ORIGINS = [PRODUCTION_ORIGIN, "http://localhost:4321"];
const PREVIEW_HOST_SUFFIX = ".namesake.workers.dev";

export function getOrigin(request: Request): string {
  return request.headers.get("Origin") ?? "";
}

/**
 * Given a request, return whether it came from a page Namesake serves.
 *
 * @example
 * isAllowedOrigin(new Request(url, { headers: { Origin: "https://namesake.fyi" } }))
 * // true
 */
export function isAllowedOrigin(request: Request): boolean {
  const origin = getOrigin(request);
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  if (!URL.canParse(origin)) return false;
  const { protocol, hostname } = new URL(origin);
  return protocol === "https:" && hostname.endsWith(PREVIEW_HOST_SUFFIX);
}
