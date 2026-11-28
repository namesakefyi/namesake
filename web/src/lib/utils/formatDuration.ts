/**
 * Given a duration in milliseconds, return it as condensed hours, minutes,
 * and seconds, leaving out any unit that is zero. Rounds to the nearest
 * second.
 *
 * @example
 * formatDuration(3_725_000)
 * // "1h 2m 5s"
 * formatDuration(200_000)
 * // "3m 20s"
 * formatDuration(3_600_000)
 * // "1h"
 * formatDuration(400)
 * // "0s"
 */
export function formatDuration(milliseconds: number): string {
  const totalSeconds = Math.max(0, Math.round(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const parts = [
    hours && `${hours}h`,
    minutes && `${minutes}m`,
    seconds && `${seconds}s`,
  ].filter(Boolean);

  return parts.length ? parts.join(" ") : "0s";
}
