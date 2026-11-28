/**
 * Given a Cloudflare rate limiter and a request, return whether the
 * request's IP address has gone over the limit. Cloudflare counts requests
 * per IP in memory, so the address is never stored.
 *
 * @example
 * await isRateLimited(env.FEEDBACK_RATE_LIMITER, request)
 * // false
 */
export async function isRateLimited(
  limiter: RateLimit,
  request: Request,
): Promise<boolean> {
  const ip = request.headers.get("CF-Connecting-IP");
  if (!ip) return false;
  const { success } = await limiter.limit({ key: ip });
  return !success;
}
