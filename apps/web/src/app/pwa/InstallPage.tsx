import { Link } from "react-router-dom";
import { PublicShell } from "@/shared/ui/Prototype";
import { usePwa } from "./PwaProvider";

export function InstallPage() {
  const pwa = usePwa();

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
          </dl>
          {!pwa.online && (
            <p role="status" className="form-note">
              Sin conexión. Puedes recorrer las pantallas ya preparadas; los
              cambios de ejemplo no se guardan ni sincronizan.
            </p>
          )}
          {pwa.refresh && (
            <button className="button secondary" onClick={pwa.showNotice}>
              Ver aviso de actualización
            </button>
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
