export const PRODUCTION_ORIGIN = "https://namesake.fyi";

const ALLOWED_ORIGINS = [PRODUCTION_ORIGIN, "http://localhost:4321"];

/**
 * Given a request, return its Origin header, or an empty string if it has
 * none.
 */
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
  return ALLOWED_ORIGINS.includes(getOrigin(request));
}
