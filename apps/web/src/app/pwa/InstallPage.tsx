import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PublicShell } from "@/shared/ui/Prototype";
import { isIndexedDbAvailable } from "./offlineDb";
import { getPushStatus, type PushSubscriptionStatus } from "./deviceApis";
import { usePwa } from "./PwaProvider";

type SwDiagnostics = {
  version: string;
  strategies: string[];
  caches: Array<{ name: string; entries: number }>;
};

export function InstallPage() {
  const pwa = usePwa();
  const [swDiag, setSwDiag] = useState<SwDiagnostics | null>(null);
  const [diagNotice, setDiagNotice] = useState<string | null>(null);
  const [pushStatus, setPushStatus] = useState<PushSubscriptionStatus>(() => ({
    supported: typeof window !== "undefined" && "Notification" in window,
    permission:
      typeof window !== "undefined" && "Notification" in window
        ? Notification.permission
        : "unsupported",
    subscribed: false,
    mode: "sw-local-notification",
  }));
  const idbReady = isIndexedDbAvailable();

  useEffect(() => {
    let active = true;
    void getPushStatus().then((st) => {
      if (active) setPushStatus(st);
    });
    return () => {
      active = false;
    };
  }, []);

  async function inspectServiceWorkerCaches() {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      setDiagNotice("Service Worker no disponible en este navegador.");
      return;
    }
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const target = navigator.serviceWorker.controller || reg?.active;
      if (!target) {
        setDiagNotice(
          "El Service Worker aún no está activo (requiere build de producción / vite preview).",
        );
        return;
      }
      const channel = new MessageChannel();
      const result = await new Promise<SwDiagnostics>((resolve, reject) => {
        const timeout = window.setTimeout(
          () => reject(new Error("Tiempo de espera agotado al consultar SW")),
          2000,
        );
        channel.port1.onmessage = (event) => {
          window.clearTimeout(timeout);
          resolve(event.data as SwDiagnostics);
        };
        target.postMessage({ type: "GET_SW_DIAGNOSTICS" }, [channel.port2]);
      });
      setSwDiag(result);
      setDiagNotice(
        `Service Worker ${result.version} verificado con ${result.caches.length} almacenes de caché activos.`,
      );
    } catch (err) {
      setDiagNotice(
        err instanceof Error
          ? err.message
          : "No se pudo consultar el Service Worker.",
      );
    }
  }

  return (
    <PublicShell title="Instalar app">
      <div className="pwa-islands">
        <section className="card pwa-hero" aria-labelledby="install-title">
          <div className="stack">
            <p className="eyebrow">QUANTIFY CORE · PWA</p>
            <h1 id="install-title" tabIndex={-1}>
              Tu espacio, a un toque.
            </h1>
            <p>
              Instala Quantify como aplicación web progresiva desde un
              navegador compatible. No se distribuye un APK de Android.
            </p>
            <div className="form-actions" style={{ gap: "12px" }}>
              {pwa.installed ? (
                <p role="status" className="form-note">
                  {pwa.standalone
                    ? "Estás usando Quantify como aplicación."
                    : "Instalación confirmada. Puedes abrir Quantify desde tus aplicaciones."}
                </p>
              ) : pwa.canInstall ? (
                <button
                  className="button secondary"
                  disabled={pwa.installing}
                  onClick={() => void pwa.installApp()}
                >
                  {pwa.installing ? "Abriendo instalador…" : "Instalar Quantify"}
                </button>
              ) : (
                <a className="button secondary" href="#installation-steps">
                  Ver cómo instalar
                </a>
              )}
            </div>
            <Link className="text-link" to="/login">
              Iniciar sesión en mi cuenta →
            </Link>
            {pwa.installMessage && <p role="status">{pwa.installMessage}</p>}
            {pwa.error && <p role="alert">{pwa.error}</p>}
          </div>
          <div
            className="pwa-install-card"
            role="group"
            aria-label="Quantify en tu dispositivo"
          >
            <img src="/pwa-192.png" width="96" height="96" alt="" />
            <strong>Quantify Core V2.0</strong>
            <span>
              Aplicación web instalable.
              <br />
              El contenido personal requiere conexión.
            </span>
            <span className="pill">PWA · shell público offline</span>
          </div>
        </section>

        <section aria-labelledby="pwa-status-title">
          <h2 id="pwa-status-title">En este dispositivo</h2>
          <dl className="pwa-status-grid">
            <div>
              <dt>Presentación</dt>
              <dd>
                {pwa.standalone
                  ? "Ventana de aplicación"
                  : pwa.installed
                    ? "Instalación confirmada"
                    : "Navegador"}
              </dd>
            </div>
            <div>
              <dt>Sin conexión</dt>
              <dd>
                {pwa.offlineAvailable
                  ? "Pantallas disponibles"
                  : pwa.development
                    ? "Requiere versión instalable"
                    : !pwa.supported
                      ? "No disponible en este navegador"
                      : "Preparación por confirmar"}
              </dd>
            </div>
            <div>
              <dt>Red del dispositivo</dt>
              <dd>{pwa.online ? "En línea" : "Sin conexión"}</dd>
            </div>
            <div>
              <dt>Almacenamiento IndexedDB</dt>
              <dd>
                {idbReady
                  ? "Disponible en el navegador"
                  : "No soportado"}
              </dd>
            </div>
            <div>
              <dt>Sincronización de cuenta</dt>
              <dd>Requiere conexión</dd>
            </div>
            <div>
              <dt>Notificaciones Push</dt>
              <dd>
                {pushStatus.permission === "granted"
                  ? "Concedidas"
                  : pushStatus.permission === "denied"
                    ? "Bloqueadas"
                    : pushStatus.permission === "unsupported"
                      ? "No soportadas"
                      : "Disponibles"}
              </dd>
            </div>
          </dl>
          {!pwa.online && (
            <p role="status" className="form-note">
              Sin conexión. El shell público sigue disponible. Los formularios
              conservan borradores en esta pestaña; las operaciones de cuenta
              necesitan conexión.
            </p>
          )}
          {pwa.refresh && (
            <button className="button secondary" onClick={pwa.showNotice}>
              Ver aviso de actualización
            </button>
          )}
        </section>

        <section className="card" aria-labelledby="pwa-diag-title">
          <h2 id="pwa-diag-title">Disponibilidad en tu dispositivo</h2>
          <p className="caption">
            La instalación, las notificaciones y los sensores dependen de los
            permisos y del soporte del navegador. El envío automático de
            operaciones sin conexión sigue pendiente.
          </p>
          <div className="qc-pwa-status-grid" style={{ marginTop: "0.9rem" }}>
            <div className="card">
              <strong>App Shell + Manifest</strong>
              <p className="caption">
                Esqueleto instantáneo, iconos any/maskable y accesos directos
                (`shortcuts`) listos para instalación desktop y móvil.
              </p>
            </div>
            <div className="card">
              <strong>Recursos públicos sin conexión</strong>
              <p className="caption">
                El shell y los recursos visuales públicos se conservan en el
                dispositivo. Los datos de cuenta y la identidad requieren red.
              </p>
            </div>
            <div className="card">
              <strong>Hardware y Sensores Web</strong>
              <p className="caption">
                Cámara WebRTC, Geolocalización GPS, Screen Wake Lock, Vibración,
                y Web Share disponibles cuando el navegador los admite.
              </p>
            </div>
          </div>
          <div className="form-actions" style={{ marginTop: "1rem" }}>
            <button
              type="button"
              className="button secondary"
              onClick={() => void inspectServiceWorkerCaches()}
            >
              Inspeccionar caché del Service Worker
            </button>

          </div>
          {diagNotice && (
            <p className="form-note" style={{ marginTop: "0.75rem" }}>
              {diagNotice}
            </p>
          )}
          {swDiag && (
            <div className="stack" style={{ marginTop: "0.75rem" }}>
              <p className="caption">
                Estrategias registradas: {swDiag.strategies.join(" · ")}
              </p>
              <ul className="caption">
                {swDiag.caches.map((c) => (
                  <li key={c.name}>
                    <code>{c.name}</code>: {c.entries} recurso(s) en CacheStorage
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section
          className="card pwa-instructions"
          id="installation-steps"
          aria-labelledby="install-steps-title"
        >
          <h2 id="install-steps-title">Guía de instalación por plataforma</h2>
          <p>
            Elige tu dispositivo para instalar Quantify en segundos:
          </p>
          <details open>
            <summary>Android (navegador compatible)</summary>
            <ol>
              <li>
                Abre este sitio en Chrome o en otro navegador con soporte PWA.
              </li>
              <li>
                En el menú del navegador, elige <strong>Instalar aplicación</strong> o <strong>Añadir a pantalla de inicio</strong>.
              </li>
              <li>Confirma la instalación. El shell puede abrirse sin conexión; los datos personales requieren red.</li>
            </ol>
          </details>
          <details>
            <summary>Chrome en computadora</summary>
            <ol>
              <li>Abre el menú de tres puntos en la esquina superior derecha.</li>
              <li>
                En «Guardar y compartir», selecciona «Instalar página como
                aplicación».
              </li>
              <li>Confirma el diálogo del navegador.</li>
            </ol>
            <a
              className="text-link"
              href="https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DDesktop&hl=es-AM"
            >
              Ayuda oficial de Chrome
            </a>
          </details>
          <details>
            <summary>Microsoft Edge</summary>
            <p>
              Abre el menú del navegador, entra en Aplicaciones y selecciona la
              opción para instalar este sitio como aplicación.
            </p>
            <a
              className="text-link"
              href="https://support.microsoft.com/es-es/edge/install-manage-or-uninstall-apps-in-microsoft-edge"
            >
              Ayuda oficial de Edge
            </a>
          </details>
          <details>
            <summary>Safari en iPhone</summary>
            <p>
              Desde el botón Compartir, elige «Añadir a pantalla de inicio» y
              activa «Abrir como app web».
            </p>
            <a
              className="text-link"
              href="https://support.apple.com/es-es/guide/iphone/iphea86e5236/ios"
            >
              Ayuda oficial de Safari
            </a>
          </details>
        </section>

        <Link className="text-link" to="/">
          Volver al inicio
        </Link>
      </div>
    </PublicShell>
  );
}
