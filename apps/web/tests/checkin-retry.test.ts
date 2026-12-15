import { expect, it, vi } from "vitest";
import { createCheckinOutbox, type OutboxStore, type PendingCheckIn } from "@/app/pwa/checkinOutbox";

// Fase 4B: los reintentos nunca duplican registros.
const command = { clientEventId: "event", businessDate: "2026-12-11", occurredAt: "2026-12-11T15:00:00Z", timeZone: "America/Mexico_City", value: 15, expectedVersion: 2, correctionReason: "Corrección" };
function setup() {
  const data = new Map<string, PendingCheckIn>();
  const store: OutboxStore = {
    async list(owner) { return structuredClone([...data.values()].filter((item) => item.owner === owner)); },
    async put(item) { data.set(item.id, structuredClone(item)); },
    async clear(owner) { for (const [key, item] of data) if (item.owner === owner) data.delete(key); },
  };
  return { data, queue: createCheckinOutbox(store, () => Date.parse("2026-12-11T15:00:00Z")) };
}

it("reintenta tras fallo de red con la misma clave y termina con un solo registro confirmado", async () => {
  const { queue, data } = setup();
  await queue.enqueue("owner", "habit", command, "key");
  const send = vi.fn().mockRejectedValueOnce(new Error("offline")).mockRejectedValueOnce(new Error("offline")).mockResolvedValue({});
  for (let i = 0; i < 4; i++) await queue.flush("owner", () => "owner", send);
  expect(send.mock.calls.map((c) => c[0].id)).toEqual(["key", "key", "key"]); // misma clave idempotente en cada intento
  expect(data.size).toBe(1);
  expect(data.get("key")?.state).toBe("synced");
});

it("encolar de nuevo el mismo comando (doble toque o reintento de UI) no crea otra entrada", async () => {
  const { queue, data } = setup();
  await queue.enqueue("owner", "habit", command, "key");
  await queue.enqueue("owner", "habit", command, "key");
  expect(data.size).toBe(1);
});

it("dos vaciados simultáneos envían una sola vez", async () => {
  const { queue } = setup();
  await queue.enqueue("owner", "habit", command, "key");
  const send = vi.fn().mockResolvedValue({});
  await Promise.all([queue.flush("owner", () => "owner", send), queue.flush("owner", () => "owner", send)]);
  expect(send).toHaveBeenCalledTimes(1);
});
