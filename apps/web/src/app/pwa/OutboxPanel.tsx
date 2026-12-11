import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useDemo } from "../DemoProvider";
import { session } from "@/features/identity/data/session";
import { apiRecordCheckIn } from "@/shared/api/client";
import { checkinOutbox, checkinStore, type PendingCheckIn } from "./checkinOutbox";
import { updateAppBadge } from "./deviceApis";

export function OutboxPanel() {
  const { state, reloadHabit } = useDemo();
  const owner = state.session?.subject;
  const [items, setItems] = useState<PendingCheckIn[]>([]);
  const [error, setError] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const refresh = useCallback(async () => {
    if (!owner || session.identity()?.subject !== owner) return;
    try {
      const before = await checkinStore.list(owner);
      if (navigator.onLine) {
        await checkinOutbox.flush(owner, () => session.identity()?.subject, (entry) =>
          apiRecordCheckIn(entry.habitId, entry.command, entry.id));
      }
      if (session.identity()?.subject !== owner) return;
      const after = await checkinStore.list(owner);
      setItems(after);
      setError("");
      for (const item of after) {
        if (item.state === "synced" && before.some((prior) => prior.id === item.id && prior.state === "pending")) {
          await reloadHabit(item.habitId, item.command.businessDate);
        }
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudieron leer los pendientes."); }
  }, [owner, reloadHabit]);
  useEffect(() => {
    void refresh();
    const trigger = () => { void refresh(); };
    const message = (event: MessageEvent) => {
      if (event.data?.type === "QC_BG_SYNC_REQUESTED") trigger();
    };
    window.addEventListener("online", trigger);
    window.addEventListener("qc-outbox", trigger);
    navigator.serviceWorker?.addEventListener("message", message);
    return () => {
      window.removeEventListener("online", trigger);
      window.removeEventListener("qc-outbox", trigger);
      navigator.serviceWorker?.removeEventListener("message", message);
    };
  }, [refresh]);
  // Icon badge = commands still waiting for the API; a bare number, no personal data. It clears at 0
  // and when the panel unmounts (logout). Unsupported browsers ignore it inside updateAppBadge.
  const pendingCount = items.filter((item) => item.state === "pending").length;
  useEffect(() => { void updateAppBadge(pendingCount); }, [pendingCount]);
  useEffect(() => () => { void updateAppBadge(0); }, []);
  if (!owner || (!items.length && !error)) return null;
  return <section className="card" aria-label="Avances pendientes" style={{ minWidth: 0, overflowWrap: "anywhere" }}>
    <h2>Avances en este dispositivo</h2>
    <p>Solo los confirmados por la API cuentan en las métricas. La evidencia permanece en tu borrador.</p>
    {error && <p role="alert">{error}</p>}
    <ul>{items.map((item) => <li key={item.id}>
      {item.command.businessDate} · {item.command.value} · {({ pending: "Pendiente", synced: "Confirmado", conflict: "Conflicto: revisa la versión del servidor", failed: "Requiere revisión manual" })[item.state]}
      {item.error && ` (${item.error})`} · <Link to={`/check-ins/${item.habitId}`}>Revisar hábito</Link>
    </li>)}</ul>
    <button className="button secondary" onClick={() => void refresh()}>Revisar sincronización</button>
    {confirmClear ? <>
      <p>Se borrarán los pendientes locales de esta cuenta. Los datos confirmados en el servidor se conservan.</p>
      <button className="button secondary" onClick={() => {
        checkinOutbox.cancel();
        void checkinStore.clear(owner).then(() => { setItems([]); setConfirmClear(false); }).catch(() => setError("No se pudieron borrar los pendientes."));
      }}>Confirmar borrado local</button>
      <button className="button secondary" onClick={() => setConfirmClear(false)}>Conservar pendientes</button>
    </> : <button className="button secondary" onClick={() => setConfirmClear(true)}>Borrar registros locales</button>}
  </section>;
}
