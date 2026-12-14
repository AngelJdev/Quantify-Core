import { expect, test } from "@playwright/test";

test("IndexedDB conserva el comando exacto entre recargas y aísla cuentas", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(async () => {
    const path = "/src/app/pwa/checkinOutbox.ts";
    const { checkinOutbox, checkinStore } = await import(path);
    await checkinStore.clear("synthetic-storage-owner");
    await checkinOutbox.enqueue("synthetic-storage-owner", "synthetic-habit", {
      clientEventId: "synthetic-id", businessDate: "2026-12-11",
      occurredAt: "2026-12-11T15:00:00Z", timeZone: "America/Mexico_City",
      value: 15, expectedVersion: 0,
    }, "synthetic-id");
  });
  await page.reload();
  const result = await page.evaluate(async () => {
    const path = "/src/app/pwa/checkinOutbox.ts";
    const { checkinOutbox, checkinStore } = await import(path);
    const before = await checkinStore.list("synthetic-storage-owner");
    const other = await checkinStore.list("synthetic-other-owner");
    const sent: unknown[] = [];
    await checkinOutbox.flush("synthetic-storage-owner", () => "synthetic-storage-owner", async (item: unknown) => { sent.push(item); });
    const after = await checkinStore.list("synthetic-storage-owner");
    await checkinStore.clear("synthetic-storage-owner");
    return { before, other, sent, after, cleared: await checkinStore.list("synthetic-storage-owner") };
  });
  expect(result.before[0]).toMatchObject({ id: "synthetic-id", state: "pending", command: { value: 15, expectedVersion: 0 } });
  expect(result.other).toEqual([]);
  expect(result.sent).toHaveLength(1);
  expect(result.after[0].state).toBe("synced");
  expect(result.cleared).toEqual([]);
  expect(JSON.stringify(result.before)).not.toMatch(/authorization|bearer|access_token/i);
});
