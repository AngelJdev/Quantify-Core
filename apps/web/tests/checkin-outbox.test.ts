import { expect, it, vi } from "vitest";
import { createCheckinOutbox, type OutboxStore, type PendingCheckIn } from "@/app/pwa/checkinOutbox";
import { ApiClientError } from "@/shared/api/ports";

const command = { clientEventId: "event", businessDate: "2026-12-11", occurredAt: "2026-12-11T15:00:00Z", timeZone: "America/Mexico_City", value: 15, expectedVersion: 2, correctionReason: "Corrección" };
function setup() {
  const data = new Map<string, PendingCheckIn>();
  const store: OutboxStore = {
    async list(owner) { return structuredClone([...data.values()].filter((item) => item.owner === owner)); },
    async put(item) { data.set(item.id, structuredClone(item)); },
    async clear(owner) { for (const [key, item] of data) if (item.owner === owner) data.delete(key); },
  };
  let clock = Date.parse("2026-12-11T15:00:00Z");
  return { data, store, queue: createCheckinOutbox(store, () => clock), advance() { clock += 25 * 3600 * 1000; } };
}
it("replays the exact absolute command, timestamp, revision and key without credentials", async () => {
  const { queue, data } = setup();
  await queue.enqueue("owner", "habit", command, "key");
  const send = vi.fn().mockResolvedValue({});
  await queue.flush("owner", () => "owner", send);
  expect(send.mock.calls[0][0]).toMatchObject({ id: "key", command });
  expect(data.get("key")?.state).toBe("synced");
  expect(JSON.stringify(data.get("key"))).not.toMatch(/authorization|bearer|access_token/i);
  await queue.flush("owner", () => "owner", send);
  expect(send).toHaveBeenCalledTimes(1);
});
it.each([[401, "pending"], [409, "conflict"], [422, "failed"], [503, "pending"], [429, "pending"]])(
  "preserves commands after HTTP %s as %s", async (status, state) => {
    const { queue, data } = setup();
    await queue.enqueue("owner", "habit", command, "key");
    await queue.flush("owner", () => "owner", async () => { throw new ApiClientError(Number(status), "test", "synthetic"); });
    expect(data.get("key")).toMatchObject({ state, command, attempts: 1 });
  },
);
it("does not send expired commands or commands owned by a different session", async () => {
  const { queue, data, advance } = setup();
  await queue.enqueue("owner", "habit", command, "key");
  const send = vi.fn();
  await queue.flush("owner", () => "other", send);
  expect(send).not.toHaveBeenCalled();
  advance();
  await queue.flush("owner", () => "owner", send);
  expect(send).not.toHaveBeenCalled();
  expect(data.get("key")?.state).toBe("failed");
});
it("never reports durable acceptance if storage fails", async () => {
  const { store } = setup();
  store.put = vi.fn().mockRejectedValue(new Error("quota"));
  await expect(createCheckinOutbox(store).enqueue("owner", "habit", command, "key")).rejects.toThrow("quota");
});
it("rejects a competing pending absolute value for the same occurrence", async () => {
  const { queue } = setup();
  await queue.enqueue("owner", "habit", command, "key");
  await expect(queue.enqueue("owner", "habit", { ...command, value: 20 }, "other-key")).rejects.toThrow(/pendiente/);
});
it("cancels late completion after local logout cleanup", async () => {
  const { queue, data, store } = setup();
  await queue.enqueue("owner", "habit", command, "key");
  let complete!: () => void;
  const send = vi.fn(() => new Promise<void>((resolve) => { complete = resolve; }));
  const work = queue.flush("owner", () => "owner", send);
  await vi.waitFor(() => expect(send).toHaveBeenCalledOnce());
  queue.cancel();
  await store.clear("owner");
  complete();
  await work;
  expect(data.size).toBe(0);
});
