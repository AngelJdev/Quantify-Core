import { afterEach, expect, it, vi } from "vitest";
import { enqueueSyncOperation, registerBackgroundSync, SYNC_TAG } from "@/app/pwa/offlineDb";

afterEach(() => vi.unstubAllGlobals());

const command = {
  ownerKey: "synthetic-subject",
  type: "checkin-record" as const,
  endpoint: "/api/v1/habits/synthetic/check-ins",
  method: "POST" as const,
  headers: { "Content-Type": "application/json" },
  body: "{}",
  description: "Synthetic test command",
};

it("never reports an operation as durable without IndexedDB", async () => {
  vi.stubGlobal("indexedDB", undefined);
  expect(await enqueueSyncOperation(command)).toBeNull();
});

it.each(["Authorization", "authorization", "Cookie", "Proxy-Authorization"])(
  "rejects credential persistence in %s before opening storage",
  async (header) => {
    await expect(enqueueSyncOperation({
      ...command,
      headers: { [header]: "synthetic-test-value" },
    })).rejects.toThrow(/credenciales/);
  },
);

it("registers the SW sync tag when Background Sync exists", async () => {
  const register = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { serviceWorker: { ready: Promise.resolve({ sync: { register } }) } });
  expect(await registerBackgroundSync()).toEqual({ supported: true, registered: true });
  expect(register).toHaveBeenCalledWith(SYNC_TAG);
});

it("reports Background Sync as unsupported instead of failing", async () => {
  vi.stubGlobal("navigator", { serviceWorker: { ready: Promise.resolve({}) } });
  expect(await registerBackgroundSync()).toEqual({ supported: false, registered: false });
});
