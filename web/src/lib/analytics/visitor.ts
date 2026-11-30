// The anonymous visitor ID for page views: a hash of the IP address and user
// agent with a salt that is replaced each day. Neither input is stored. Salts
// live in Workers KV, which expires each one shortly after its day ends and,
// unlike D1, has no point-in-time restore to bring it back, so once it's gone
// its hashes can't be traced back to anyone or linked to another day's.

const VISITOR_ID_LENGTH = 16;
const DAY_MS = 24 * 60 * 60 * 1000;
// How long a salt outlives its day, for requests that started just before
// midnight.
const SALT_GRACE_MS = 5 * 60 * 1000;

const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

/**
 * Given a date, return its UTC day, the key for that day's salt.
 *
 * @example
 * utcDay(new Date("2026-11-29T23:30:00Z"))
 * // "2026-11-29"
 */
export function utcDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

// Salts this isolate has read or made, so each makes at most one per day.
const remembered = new Map<string, string>();

/**
 * Given the salts namespace, return today's salt, making it on first use. It
 * expires five minutes after the UTC day ends. KV is eventually consistent,
 * so in the first minute of a day two locations can each make a salt; the
 * last one written wins everywhere within about a minute.
 */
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

/** Forget the salts this isolate remembers. For tests. */
export function forgetSalts(): void {
  remembered.clear();
}

/**
 * Given a salt, an IP address and a user agent, return a visitor ID: the
 * start of their SHA-256 hash, in hex.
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
