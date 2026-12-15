import { useEffect, useState } from "react";
import { usePwa } from "./PwaProvider";
import "./pwa.css";

export function PwaControls() {
  const pwa = usePwa();
  const { ready, refresh, canInstall, error, updating } = pwa;
  const [confirmUpdate, setConfirmUpdate] = useState(false);
  // Purely informative notice: no update, install offer or error pending.
  const informative = ready && !refresh && !canInstall && !error;
  const { noticeOpen, dismissNotice } = pwa;
  useEffect(() => {
    if (!informative || !noticeOpen) return;
    const timer = window.setTimeout(
      dismissNotice,
      // En móvil el aviso se superpone al contenido: dura menos que en escritorio.
      window.matchMedia?.("(max-width: 800px)").matches ? 5000 : 8000,
    );
    return () => window.clearTimeout(timer);
  }, [informative, noticeOpen, dismissNotice]);
  // Un aviso solo informativo no debe tapar contenido: desaparece en cuanto la persona empieza a desplazarse.
  useEffect(() => {
    if (!informative || !noticeOpen) return;
    const dismiss = () => dismissNotice();
    window.addEventListener("scroll", dismiss, { passive: true, once: true });
    return () => window.removeEventListener("scroll", dismiss);
  }, [informative, noticeOpen, dismissNotice]);
  if (!pwa.noticeOpen || (!ready && !refresh && !canInstall && !error)) return null;
  return (
    <aside id="pwa-notice" className={informative ? "pwa-panel pwa-panel-info" : "pwa-panel"} aria-label="Aplicación instalable">
      {error && <p role="status">{error}</p>}
      {refresh ? (
        <>
          <p role="status"><strong>Hay una nueva versión disponible.</strong></p>
          <p>Actualizar recarga esta ventana, termina su sesión en memoria y restablece sus hábitos, avances y formularios de ejemplo.</p>
          {confirmUpdate ? (
            <>
              <p>¿Quieres descartar los cambios temporales y actualizar?</p>
              <button className="button primary" disabled={updating} onClick={() => void pwa.applyUpdate()}>{updating ? "Actualizando…" : "Descartar y actualizar"}</button>
              <button className="button secondary" disabled={updating} onClick={() => setConfirmUpdate(false)}>Conservar cambios</button>
            </>
          ) : (
            <button className="button primary" onClick={() => setConfirmUpdate(true)}>Revisar actualización</button>
          )}
        </>
      ) : ready ? (
        <p role="status">
          Listo: la parte pública de la app ya funciona sin conexión.
        </p>
      ) : null}
      {canInstall && (
        <button
          className="button primary"
          disabled={pwa.installing}
          onClick={() => void pwa.installApp()}
        >
          Instalar aplicación
        </button>
      )}
      <button className="button secondary" disabled={updating} onClick={() => {
        pwa.dismissNotice();
        setConfirmUpdate(false);
      }}>{refresh ? "Más tarde" : informative ? "Entendido" : "Cerrar aviso"}</button>
    </aside>
  );
}
