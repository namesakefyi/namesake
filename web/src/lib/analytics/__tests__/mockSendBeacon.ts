import { vi } from "vitest";

export function mockSendBeacon() {
  const sendBeacon = vi.fn((_url: string, _body: string) => true);
  Object.defineProperty(navigator, "sendBeacon", {
    value: sendBeacon,
    configurable: true,
  });
  return () => sendBeacon.mock.calls.map(([, body]) => JSON.parse(body));
}
