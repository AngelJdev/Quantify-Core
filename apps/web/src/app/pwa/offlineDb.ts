// Robust IndexedDB persistence & Background Sync queue for Quantify Core PWA.
export const OFFLINE_DB_NAME = "quantify-core-pwa-db";
export const OFFLINE_DB_VERSION = 1;
export const SYNC_TAG = "quantify-offline-sync";

export const STORE_SNAPSHOTS = "workspace_snapshot";
export const STORE_SYNC_QUEUE = "sync_queue";
export const STORE_SETTINGS = "pwa_settings";

export type SyncOperationType =
  | "habit-create"
  | "habit-patch"
  | "habit-status"
  | "checkin-record"
  | "evidence-save"
  | "profile-save";

export type SyncQueueItem = {
  id: string;
  ownerKey: string;
  type: SyncOperationType;
  endpoint: string;
  method: "POST" | "PATCH";
  headers: Record<string, string>;
  body: string;
  description: string;
  createdAt: string;
  attempts: number;
  lastError?: string;
};

export type WorkspaceSnapshotRecord = {
  ownerKey: string;
  updatedAt: string;
  payload: unknown;
};

function hasIndexedDb(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.indexedDB !== "undefined" &&
    window.indexedDB !== null
  );
}

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (!hasIndexedDb()) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(
        OFFLINE_DB_NAME,
        OFFLINE_DB_VERSION,
      );
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_SNAPSHOTS)) {
          db.createObjectStore(STORE_SNAPSHOTS, { keyPath: "ownerKey" });
        }
        if (!db.objectStoreNames.contains(STORE_SYNC_QUEUE)) {
          db.createObjectStore(STORE_SYNC_QUEUE, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
          db.createObjectStore(STORE_SETTINGS, { keyPath: "key" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveWorkspaceSnapshot<T>(
  ownerKey: string,
  payload: T,
): Promise<boolean> {
  const db = await openOfflineDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SNAPSHOTS, "readwrite");
      const store = tx.objectStore(STORE_SNAPSHOTS);
      const record: WorkspaceSnapshotRecord = {
        ownerKey,
        updatedAt: new Date().toISOString(),
        payload,
      };
      store.put(record);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function loadWorkspaceSnapshot<T>(
  ownerKey: string,
): Promise<{ payload: T; updatedAt: string } | null> {
  const db = await openOfflineDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SNAPSHOTS, "readonly");
      const store = tx.objectStore(STORE_SNAPSHOTS);
      const req = store.get(ownerKey);
      req.onsuccess = () => {
        db.close();
        const rec = req.result as WorkspaceSnapshotRecord | undefined;
        resolve(
          rec
            ? { payload: rec.payload as T, updatedAt: rec.updatedAt }
            : null,
        );
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function enqueueSyncOperation(
  item: Omit<SyncQueueItem, "id" | "createdAt" | "attempts">,
): Promise<SyncQueueItem | null> {
  // Reserved for a future foreground queue; credentials must remain in memory.
  if (Object.keys(item.headers).some((key) => /^(authorization|cookie|proxy-authorization)$/i.test(key))) {
    throw new Error("No se permite persistir credenciales en la cola offline.");
  }
  const db = await openOfflineDb();
  const fullItem: SyncQueueItem = {
    ...item,
    id:
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `sync-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    createdAt: new Date().toISOString(),
    attempts: 0,
  };
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SYNC_QUEUE, "readwrite");
      tx.objectStore(STORE_SYNC_QUEUE).put(fullItem);
      tx.oncomplete = () => {
        db.close();
        resolve(fullItem);
      };
      tx.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function listSyncQueue(ownerKey?: string): Promise<SyncQueueItem[]> {
  const db = await openOfflineDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SYNC_QUEUE, "readonly");
      const req = tx.objectStore(STORE_SYNC_QUEUE).getAll();
      req.onsuccess = () => {
        db.close();
        const all = (req.result as SyncQueueItem[] | undefined) ?? [];
        const filtered = ownerKey
          ? all.filter((item) => item.ownerKey === ownerKey)
          : all;
        filtered.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        resolve(filtered);
      };
      req.onerror = () => {
        db.close();
        resolve([]);
      };
    } catch {
      db.close();
      resolve([]);
    }
  });
}

export async function removeSyncOperation(id: string): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SYNC_QUEUE, "readwrite");
      tx.objectStore(STORE_SYNC_QUEUE).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function updateSyncOperationAttempt(
  item: SyncQueueItem,
  errorMessage: string,
): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SYNC_QUEUE, "readwrite");
      tx.objectStore(STORE_SYNC_QUEUE).put({
        ...item,
        attempts: item.attempts + 1,
        lastError: errorMessage,
      });
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function countSyncQueue(ownerKey?: string): Promise<number> {
  const items = await listSyncQueue(ownerKey);
  return items.length;
}

export async function registerBackgroundSync(
  tag: string = SYNC_TAG,
): Promise<{ supported: boolean; registered: boolean }> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return { supported: false, registered: false };
  }
  try {
    const registration = await navigator.serviceWorker.ready;
    const syncManager = (
      registration as ServiceWorkerRegistration & {
        sync?: { register: (t: string) => Promise<void> };
      }
    ).sync;
    if (!syncManager || typeof syncManager.register !== "function") {
      return { supported: false, registered: false };
    }
    await syncManager.register(tag);
    return { supported: true, registered: true };
  } catch {
    return { supported: false, registered: false };
  }
}

export async function savePwaSetting(
  key: string,
  value: unknown,
): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SETTINGS, "readwrite");
      tx.objectStore(STORE_SETTINGS).put({
        key,
        value,
        updatedAt: new Date().toISOString(),
      });
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function loadPwaSetting<T>(key: string): Promise<T | null> {
  const db = await openOfflineDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SETTINGS, "readonly");
      const req = tx.objectStore(STORE_SETTINGS).get(key);
      req.onsuccess = () => {
        db.close();
        const rec = req.result as { value?: T } | undefined;
        resolve(rec?.value ?? null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export function isIndexedDbAvailable(): boolean {
  return hasIndexedDb();
}
