// Anonymous visitor IDs: a hash of IP address and user agent with a daily
// salt, kept in KV until shortly after its day ends.

const VISITOR_ID_LENGTH = 16;

const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

const DAY_MS = 24 * 60 * 60 * 1000;

const dayOf = (time: number) => new Date(time).toISOString().slice(0, 10);

/**
 * Given the salts namespace, return today's salt, making it on first use.
 * During the last UTC hour it also makes tomorrow's, so KV settles on one
 * salt before midnight.
 */
export async function todaysSalt(
  salts: KVNamespace,
  now = new Date(),
): Promise<string> {
  const day = dayOf(now.getTime());
  const salt = (await salts.get(day)) ?? (await makeSalt(salts, day));
  if (now.getUTCHours() === 23) {
    const tomorrow = dayOf(now.getTime() + DAY_MS);
    if (!(await salts.get(tomorrow))) await makeSalt(salts, tomorrow);
  }
  return salt;
}

async function makeSalt(salts: KVNamespace, day: string): Promise<string> {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(32)));
  // Five minutes past the day's end: KV rejects expirations under a minute away.
  const expiration = (Date.parse(`${day}T00:05:00Z`) + DAY_MS) / 1000;
  try {
    await salts.put(day, salt, { expiration });
  } catch {
    // KV limits writes to a key to one a second; a concurrent salt wins.
  }
  return salt;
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
