import type { CheckInCommand } from "@/shared/api/schema";
import { ApiClientError } from "@/shared/api/ports";

export type PendingCheckIn = {
  id: string;
  owner: string;
  habitId: string;
  command: CheckInCommand;
  createdAt: number;
  state: "pending" | "synced" | "conflict" | "failed";
  attempts: number;
  error?: string;
};
export interface OutboxStore {
  list(owner: string): Promise<PendingCheckIn[]>;
  put(item: PendingCheckIn): Promise<void>;
  clear(owner: string): Promise<void>;
}

// Separate schema from the historical generic HTTP queue: no headers or URLs.
async function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) return reject(new Error("IndexedDB no disponible."));
    const request = indexedDB.open("quantify-checkin-outbox", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("commands", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("No se pudo abrir el almacenamiento de pendientes."));
    request.onblocked = () => reject(new Error("Otra ventana bloquea el almacenamiento de pendientes."));
  });
}
async function transaction<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("commands", mode);
    const request = operation(tx.objectStore("commands"));
    tx.oncomplete = () => { db.close(); resolve(request.result); };
    tx.onerror = tx.onabort = () => { db.close(); reject(new Error("No se pudo conservar el cambio en este dispositivo.")); };
  });
}
export const checkinStore: OutboxStore = {
  async list(owner) {
    const all = await transaction<PendingCheckIn[]>("readonly", (store) => store.getAll());
    return all.filter((item) => item.owner === owner).sort((a, b) => a.createdAt - b.createdAt);
  },
  async put(item) { await transaction("readwrite", (store) => store.put(item)); },
  async clear(owner) {
    const db = await database();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("commands", "readwrite");
      const store = tx.objectStore("commands");
      const cursor = store.openCursor();
      cursor.onsuccess = () => {
        const entry = cursor.result;
        if (!entry) return;
        if ((entry.value as PendingCheckIn).owner === owner) entry.delete();
        entry.continue();
      };
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = tx.onabort = () => { db.close(); reject(new Error("No se pudieron borrar los pendientes de la cuenta.")); };
    });
  },
};

export class QueuedCheckIn extends Error {
  constructor() { super("Avance pendiente en este dispositivo. Todavía no está confirmado por la API."); }
}

// Prototype policy: opt-in, 50 records, 24h automatic replay window. Expiration
// preserves the command as failed until explicit review/logout; it never drops it.
export function createCheckinOutbox(store: OutboxStore, now = Date.now) {
  let active: Promise<void> | undefined;
  let epoch = 0;
  return {
    cancel() { epoch++; },
    async enqueue(owner: string, habitId: string, command: CheckInCommand, id: string) {
      const run = async () => {
      const entries = await store.list(owner);
      const replay = entries.find((entry) => entry.id === id);
      if (replay) {
        if (JSON.stringify(replay.command) !== JSON.stringify(command) || replay.habitId !== habitId) {
          throw new Error("La clave pendiente ya identifica otro comando.");
        }
        return;
      }
      if (entries.some((entry) => entry.habitId === habitId && entry.command.businessDate === command.businessDate && entry.state !== "synced")) {
        throw new Error("Ya hay un avance pendiente para ese hábito y fecha. Revisa la cola antes de enviar otro.");
      }
      if (entries.length >= 50) throw new Error("Revisa o borra los pendientes antes de guardar más cambios.");
      await store.put({ id, owner, habitId, command: structuredClone(command), createdAt: now(), attempts: 0, state: "pending" });
      };
      if (globalThis.navigator?.locks) await navigator.locks.request("quantify-checkin-outbox", run);
      else await run();
    },
    flush(owner: string, currentOwner: () => string | undefined, send: (item: PendingCheckIn) => Promise<unknown>) {
      if (active) return active;
      const started = epoch;
      const ownsSession = () => started === epoch && currentOwner() === owner;
      const run = async () => {
        for (const entry of await store.list(owner)) {
          if (!ownsSession()) break;
          if (entry.state !== "pending") continue;
          if (now() - entry.createdAt > 24 * 60 * 60 * 1000) {
            await store.put({ ...entry, state: "failed", error: "Caducó el reenvío automático. Conserva el dato para revisión manual." });
            continue;
          }
          try {
            await send(entry);
            if (!ownsSession()) break;
            await store.put({ ...entry, state: "synced", attempts: entry.attempts + 1, error: undefined });
          } catch (error) {
            if (!ownsSession()) break;
            const status = error instanceof ApiClientError ? error.status : 0;
            const state = status === 409 ? "conflict" : status >= 400 && status < 500 && ![401, 408, 429].includes(status) ? "failed" : "pending";
            await store.put({ ...entry, state, attempts: entry.attempts + 1, error: status ? `HTTP ${status}` : "Red no disponible" });
            // Preserve ordering on transient failures and never renew identity here.
            if (state === "pending") break;
          }
        }
      };
      active = (globalThis.navigator?.locks
        ? navigator.locks.request("quantify-checkin-outbox", run)
        : run()).then(() => undefined).finally(() => { active = undefined; });
      return active;
    },
  };
}
export const checkinOutbox = createCheckinOutbox(checkinStore);
