import { useEffect, useRef, useState } from "react";
import { useDemo } from "../DemoProvider";
import { checkinStore } from "./checkinOutbox";

/** Estado de conexión visible en todas las pantallas: sin red, cuántos avances esperan y confirmación al volver. */
export function ConnectionStatus() {
  const { state } = useDemo();
  const owner = state.session?.subject;
  const [online, setOnline] = useState(navigator.onLine);
  const [pending, setPending] = useState(0);
  const [restored, setRestored] = useState<string | null>(null);
  const pendingRef = useRef(0);
  const timer = useRef<number>(0);

  useEffect(() => {
    let alive = true;
    const count = async () => {
      if (!owner) return setPending(0);
      try {
        const n = (await checkinStore.list(owner)).filter((i) => i.state === "pending").length;
        if (alive) {
          pendingRef.current = n;
          setPending(n);
        }
      } catch {
        /* sin IndexedDB no hay cola que contar */
      }
    };
    void count();
    const up = () => {
      setOnline(true);
      setRestored(pendingRef.current > 0 ? `Conexión restablecida · sincronizando ${pendingRef.current} ${pendingRef.current === 1 ? "avance" : "avances"}…` : "Conexión restablecida");
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setRestored(null), 4000);
      window.setTimeout(count, 1500);
    };
    const down = () => {
      setOnline(false);
      setRestored(null);
      void count();
    };
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    window.addEventListener("qc-outbox", count);
    return () => {
      alive = false;
      window.clearTimeout(timer.current);
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
      window.removeEventListener("qc-outbox", count);
    };
  }, [owner]);

  if (online && !restored) return null;
  return (
    <p className={`form-note connection-status ${online ? "is-restored" : "is-offline"}`} role="status">
      {online
        ? restored
        : `Sin conexión. Puedes consultar lo cargado; los cambios requieren red.${pending > 0 ? ` ${pending} ${pending === 1 ? "avance pendiente" : "avances pendientes"} de sincronizar.` : ""}`}
    </p>
  );
}
