import { vi } from "vitest";

/** Replaces `navigator.sendBeacon` and reads back the events it was sent. */
export function mockSendBeacon() {
  const sendBeacon = vi.fn((_url: string, _body: string) => true);
  Object.defineProperty(navigator, "sendBeacon", {
    value: sendBeacon,
    configurable: true,
  });
  return () => sendBeacon.mock.calls.map(([, body]) => JSON.parse(body));
}
