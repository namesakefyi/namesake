// Anonymous visitor IDs: a hash of IP address and user agent with a daily
// salt, kept in KV until shortly after its day ends.

const VISITOR_ID_LENGTH = 16;
const DAY_MS = 24 * 60 * 60 * 1000;
// Covers requests that started just before midnight.
const SALT_GRACE_MS = 5 * 60 * 1000;

const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

/**
 * Given a date, return its UTC day, the salt's KV key.
 *
 * @example
 * utcDay(new Date("2026-11-29T23:30:00Z"))
 * // "2026-11-29"
 */
export function utcDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

// Per-isolate cache, so each isolate makes at most one salt a day.
const remembered = new Map<string, string>();

/** Given the salts namespace, return today's salt, making it on first use. */
export async function todaysSalt(
  salts: KVNamespace,
  now = new Date(),
): Promise<string> {
  const day = utcDay(now);
  const known = remembered.get(day) ?? (await salts.get(day));
  if (known) {
    remembered.set(day, known);
    return known;
  }

  remembered.clear();
  const salt = toHex(crypto.getRandomValues(new Uint8Array(32)));
  remembered.set(day, salt);
  const dayEnd = Date.parse(`${day}T00:00:00Z`) + DAY_MS;
  await salts.put(day, salt, {
    expiration: Math.ceil((dayEnd + SALT_GRACE_MS) / 1000),
  });
  return salt;
}

/** Clear the per-isolate cache. For tests. */
export function forgetSalts(): void {
  remembered.clear();
}

/**
 * Given a salt, an IP address and a user agent, return a truncated SHA-256
 * hash in hex.
 *
 * @example
 * await visitorId("9b2…", "203.0.113.7", "Mozilla/5.0 …")
 * // "4e07408562bedb8b"
 */
export async function visitorId(
  salt: string,
  ip: string,
  userAgent: string,
): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${salt}\n${ip}\n${userAgent}`),
  );
  return toHex(new Uint8Array(digest)).slice(0, VISITOR_ID_LENGTH);
}
