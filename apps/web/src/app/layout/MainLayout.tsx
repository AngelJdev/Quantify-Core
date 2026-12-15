import { useDemo } from "@/app/DemoProvider";
import { OutboxPanel } from "@/app/pwa/OutboxPanel";
import { ConnectionStatus } from "@/app/pwa/ConnectionStatus";
import { evaluateAllAchievements } from "@/features/achievements/data/achievements";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { session } from "@/features/identity/data/session";
import {
  Link,
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { Icon, type IconName } from "@/shared/ui/Icon";
import { Wordmark, ThemeButton, islandStyle } from "@/shared/ui/Prototype";
import { AppearanceButton } from "@/app/appearance/AppearanceControls";
import { BottomSheet } from "@/shared/ui/BottomSheet";
import {
  useSurfaceMotion,
  useFluidNavigation,
} from "@/app/appearance/useSurfaceMotion";

const navigation: [string, string, IconName][] = [
  ["hoy", "Hoy", "hoy"],
  ["analisis", "Progreso", "analisis"],
  ["sugerencias", "IA hábitos", "sugerencias"],
  ["ajustes", "Perfil", "perfil"],
];

// Barra inferior móvil: la acción central (＋) se inserta tras el segundo destino.
const mobileTabs: [string, string, IconName][] = [
  ["hoy", "Hoy", "hoy"],
  ["analisis", "Progreso", "analisis"],
  ["amigos", "Social", "amigos"],
  ["ajustes", "Perfil", "perfil"],
];

// Sección de la barra móvil a la que pertenece cada ruta; las demás (p. ej. IA hábitos) no marcan ninguna.
const mobileSections: Record<string, string> = {
  hoy: "hoy", dashboard: "hoy", habitos: "hoy", nuevo: "hoy", detalle: "hoy", editar: "hoy", "check-ins": "hoy",
  analisis: "analisis", historial: "analisis", logros: "analisis",
  amigos: "amigos",
  ajustes: "ajustes", avisos: "ajustes",
};

const quickActions: [string, string, string, IconName][] = [
  ["/check-ins", "Registrar avance", "Anota el progreso de hoy en uno de tus hábitos.", "confirmado"],
  ["/nuevo", "Nuevo hábito", "Define meta, frecuencia y recordatorio.", "crear"],
  ["/sugerencias", "Asistente IA", "Recibe ideas de rutinas pensadas para ti.", "sugerencias"],
  ["/analisis?compartir=1", "Compartir tarjeta", "Genera una imagen de tu semana para compartir.", "analisis"],
];

const shortcuts: [string, string, IconName][] = [
  ["habitos", "Mis hábitos", "habitos"],
  ["amigos", "Social", "amigos"],
  ["logros", "Logros", "confirmado"],
  ["historial", "Historial", "historial"],
  ["avisos", "Avisos", "recordatorio"],
];

const titles: Record<string, [string, string]> = {
  hoy: [
    "Tu rutina, a tu ritmo",
    "Registra tus hábitos con un clic, observa tu progreso y mantén tu constancia.",
  ],
  habitos: [
    "Hábitos con intención",
    "Organiza tus rutinas diarias, registra avances rápidos y consulta sus gráficas.",
  ],
  nuevo: [
    "Diseña tu próximo hábito",
    "Define tu meta diaria, frecuencia y recordatorio para construir constancia.",
  ],
  detalle: [
    "Un paso más cerca",
    "Gráficas individuales, registro rápido, evidencias y evolución de tu hábito.",
  ],
  editar: [
    "Dale un nuevo ritmo",
    "Actualiza tu meta o programación conservando todo tu historial anterior.",
  ],
  "check-ins": [
    "Cada avance cuenta",
    "Registra tu progreso diario con notas de reflexión y evidencia fotográfica.",
  ],
  analisis: [
    "Observa tu constancia",
    "Gráficas semanales, mensuales, mapa de calor y desglose por hábito.",
  ],
  logros: [
    "Tus logros y medallas",
    "Desbloquea 36 logros funcionales al mantener tu constancia y cumplir tus metas.",
  ],
  historial: [
    "Cada avance tiene historia",
    "Línea de tiempo de registros confirmados y galería de evidencias fotográficas.",
  ],
  sugerencias: [
    "Ideas con contexto",
    "Explora rutinas recomendadas para fortalecer tu energía, enfoque y bienestar.",
  ],
  avisos: [
    "Todo en su momento",
    "Recordatorios de rutina, avances recientes y notificaciones de tu cuenta.",
  ],
  ajustes: [
    "Tu espacio, tus decisiones",
    "Personaliza tu perfil, fotografía, apariencia visual, privacidad y dispositivos.",
  ],
  amigos: [
    "Amigos y retos",
    "Conecta por código o nombre, comparte avances y compite en retos con tus amigos.",
  ],
};

// Nombre corto de cada sección para la cabecera compacta móvil; el h1 largo sigue disponible para lectores de pantalla.
const shortTitles: Record<string, string> = {
  hoy: "Hoy",
  habitos: "Mis hábitos",
  nuevo: "Nuevo hábito",
  detalle: "Hábito",
  editar: "Editar hábito",
  "check-ins": "Registrar avance",
  analisis: "Progreso",
  logros: "Logros",
  historial: "Historial",
  sugerencias: "IA hábitos",
  avisos: "Avisos",
  amigos: "Social",
  ajustes: "Perfil",
};

export function MainLayout() {
  const navigate = useNavigate();
  const {
    state,
    habits,
    endSession,
    demonstration,
    socialPendingCount,
    unreadNudgesCount,
    activeNudgeAlert,
    dismissNudgeAlert,
    syncWithBackend,
  } = useDemo();
  const oidcState = useSyncExternalStore(session.subscribe, session.snapshot);
  const [logoutError, setLogoutError] = useState("");
  const achievementsSummary = useMemo(
    () => evaluateAllAchievements(state, habits),
    [state, habits],
  );

  async function handleLogoutClick() {
    try {
      await endSession();
      navigate("/login", { replace: true });
    } catch {
      setLogoutError("No se pudieron borrar los pendientes locales. Revisa el almacenamiento del navegador y vuelve a cerrar sesión.");
    }
  }

  const { pathname } = useLocation(),
    page = pathname.split("/")[1];
  const [title, description] = titles[page === "dashboard" ? "hoy" : page] || [
    "Esta página no está aquí",
    "El enlace no corresponde a una vista disponible.",
  ];
  const section = ["hoy", "dashboard"].includes(page)
    ? "hoy"
    : page === "analisis"
      ? "analisis"
      : page === "sugerencias"
        ? "sugerencias"
        : page === "ajustes"
          ? "ajustes"
          : "";
  const heading = useRef<HTMLHeadingElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [compact, setCompact] = useState(false),
    [online, setOnline] = useState(navigator.onLine);
  const surfaceRoot = useRef<HTMLDivElement>(null);

  useSurfaceMotion(surfaceRoot, pathname);
  useFluidNavigation(surfaceRoot, pathname, compact);

  useEffect(() => {
    const change = () => setOnline(navigator.onLine);
    window.addEventListener("online", change);
    window.addEventListener("offline", change);
    return () => {
      window.removeEventListener("online", change);
      window.removeEventListener("offline", change);
    };
  }, []);

  useEffect(() => {
    document.title = title + " · Quantify Core";
    heading.current?.focus();
    setMenuOpen(false);
    setActionsOpen(false);
    window.scrollTo(0, 0);
  }, [pathname, title]);

  const waitingForSession =
    !state.session &&
    !demonstration &&
    (oidcState === "idle" ||
      oidcState === "connecting" ||
      (oidcState === "authenticated" && !state.syncError));

  if (waitingForSession) {
    return (
      <main className="welcome-page" role="status">
        <section className="card">
          <p className="eyebrow">CONECTANDO TU CUENTA</p>
          <h1>Cargando tu espacio personal…</h1>
          <p>Sincronizando tus hábitos, avances y amigos desde tu cuenta.</p>
        </section>
      </main>
    );
  }

  if (
    !state.session &&
    !demonstration &&
    oidcState === "authenticated" &&
    state.syncError
  ) {
    return (
      <main className="welcome-page" role="alert">
        <section className="card">
          <p className="eyebrow">ERROR DE SINCRONIZACIÓN</p>
          <h1>No pudimos cargar tu espacio</h1>
          <p>{state.syncError}</p>
          <div className="form-actions">
            <button
              type="button"
              className="button primary"
              onClick={() => {
                const identity = session.identity();
                if (identity) void syncWithBackend(identity);
              }}
            >
              Reintentar
            </button>
            <button
              type="button"
              className="button secondary"
              onClick={() => void handleLogoutClick()}
            >
              Cerrar sesión
            </button>
          </div>
        </section>
      </main>
    );
  }

  if (!state.session && !demonstration) {
    return <Navigate to="/login" replace />;
  }

  function primaryLinks() {
    return navigation.map(([path, label, icon]) => (
      <Link
        to={"/" + path}
        key={path}
        aria-current={section === path ? "page" : undefined}
        title={label}
        onClick={() => setMenuOpen(false)}
      >
        <Icon name={icon} />
        <span className="rail-label">{label}</span>
      </Link>
    ));
  }

  function shortcutLinks() {
    return shortcuts.map(([path, label, icon]) => (
      <Link
        to={"/" + path}
        key={path}
        aria-current={page === path ? "page" : undefined}
        title={label}
        onClick={() => setMenuOpen(false)}
      >
        <Icon name={icon} />
        <span className="rail-label">{label}</span>
        {path === "amigos" && socialPendingCount > 0 ? (
          <span className="social-nav-badge" aria-label={`${socialPendingCount} pendientes`}>
            {socialPendingCount}
          </span>
        ) : null}
      </Link>
    ));
  }

  return (
    <div
      ref={surfaceRoot}
      className={"island-app " + (compact ? "rail-compact" : "")}
      style={islandStyle}
    >
      <a
        href="#content"
        className="skip-link"
        onClick={(e) => {
          e.preventDefault();
          heading.current?.focus();
        }}
      >
        Saltar al contenido
      </a>
      <header className="island-header app-header">
        <Link
          to="/hoy"
          className="personal-mark"
          aria-label="Tu espacio personal"
        >
          <Wordmark personal />
        </Link>
        <span className="app-header-title" aria-hidden="true">
          {shortTitles[page === "dashboard" ? "hoy" : page] ?? title}
        </span>
        <div className="top-actions">
          <Link
            to="/logros"
            className="qc-level-badge-link"
            title="Ver tus logros"
          >
            <span className="qc-level-dot" aria-hidden="true" />
            <span>Nivel {achievementsSummary.level}</span>
          </Link>
          <span className="connection">
            <i className={online ? "" : "offline"} />
            {online ? "En línea" : "Sin conexión"}
          </span>
          <ThemeButton />
          <AppearanceButton />
          <Link
            className="icon-button qc-bell-button"
            to="/avisos"
            aria-label="Ver avisos"
          >
            <Icon name="recordatorio" />
            {unreadNudgesCount > 0 ? (
              <span className="qc-bell-badge" aria-label={`${unreadNudgesCount} ánimos nuevos`}>
                {unreadNudgesCount}
              </span>
            ) : null}
          </Link>
          <Link
            className={
              state.profile.avatarDataUrl
                ? "island-profile has-avatar"
                : "island-profile"
            }
            to="/ajustes"
            aria-label="Mi perfil"
            title={state.profile.displayName || "Mi perfil"}
          >
            {state.profile.avatarDataUrl ? (
              <img
                src={state.profile.avatarDataUrl}
                alt=""
                className="island-profile-avatar"
              />
            ) : (
              <Icon name="perfil" />
            )}
          </Link>
          <button
            type="button"
            className="header-logout-btn"
            onClick={() => void handleLogoutClick()}
            aria-label="Cerrar sesión"
          >
            <Icon name="cancelar" />
            <span>Cerrar sesión</span>
          </button>
          <button
            className="icon-button mobile-menu-trigger"
            onClick={(event) => {
              // Safari no enfoca los botones al pulsarlos; sin esto el foco no tendría a dónde volver al cerrar la hoja.
              event.currentTarget.focus();
              setMenuOpen(true);
            }}
            aria-label="Abrir menú"
            aria-haspopup="dialog"
          >
            <Icon name="menu" />
          </button>
        </div>
      </header>
      <div className="island-body">
        <aside className="island-rail" aria-label="Navegación de escritorio">
          <button
            className="rail-toggle"
            aria-label={compact ? "Expandir navegación" : "Contraer navegación"}
            aria-expanded={!compact}
            aria-controls="primary-navigation"
            onClick={() => setCompact(!compact)}
          >
            <Icon name="menu" />
            <span className="rail-label">Contraer</span>
          </button>
          <nav id="primary-navigation" aria-label="Navegación principal">
            {primaryLinks()}
          </nav>
          <div className="rail-shortcuts">
            <p className="rail-label">EN TU ESPACIO</p>
            <nav aria-label="Accesos rápidos">{shortcutLinks()}</nav>
          </div>
          <div className="rail-privacy">
            <Icon name="privacidad" />
            <div className="rail-label">
              <strong>Cuenta verificada</strong>
              <p>{state.profile.displayName}</p>
              <Link to="/instalar">Descargar app ↗</Link>
            </div>
          </div>
          <button
            className="sidebar-logout-btn"
            onClick={() => void handleLogoutClick()}
          >
            <Icon name="cancelar" />
            <span className="rail-label">Cerrar sesión</span>
          </button>
        </aside>
        <main id="content" className="island-content">
          {logoutError && <p role="alert">{logoutError}</p>}
          {state.session && <OutboxPanel />}
          {demonstration && !state.session && (
            <aside aria-label="Modo demostración" className="card demo-banner">
              <span>Demostración · Datos de ejemplo, cambios temporales en esta pestaña.</span>{" "}
              <Link to="/login">
                Acceder<span className="demo-banner__more"> a mi cuenta</span>
              </Link>
            </aside>
          )}
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                {page === "hoy" || page === "dashboard"
                  ? "UN MOMENTO PARA TI"
                  : "QUANTIFY · TU ESPACIO PERSONAL"}
              </div>
              <h1 ref={heading} tabIndex={-1}>
                {title}
              </h1>
              <p>{description}</p>
            </div>
            {["hoy", "habitos", "dashboard"].includes(page) && (
              <Link className="button primary" to="/nuevo">
                <Icon name="crear" />
                Crear hábito
              </Link>
            )}
          </div>
          <ConnectionStatus />
          <div className="island-scene" key={pathname}>
            <Outlet />
          </div>
          <footer className="page-footer">
            <span>Quantify · A tu ritmo.</span>
            <Link to="/logros">Logros</Link>
            <Link to="/ajustes?seccion=Privacidad">Tu privacidad</Link>
            <Link to="/">Inicio</Link>
          </footer>
        </main>
      </div>
      <BottomSheet
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        title="Tu espacio"
        closeLabel="Cerrar menú"
        className="navigation-sheet"
      >
        <nav aria-label="Menú móvil">
          {primaryLinks()}
          {shortcutLinks()}
          <Link to="/instalar">Instalar app</Link>
        </nav>
        <div className="navigation-sheet__tools">
          <ThemeButton showLabel />
          <AppearanceButton />
        </div>
        <div className="navigation-sheet__session">
          <Link to="/">Inicio</Link>
          <button
            className="sidebar-logout-btn"
            onClick={() => void handleLogoutClick()}
          >
            Cerrar sesión
          </button>
        </div>
      </BottomSheet>
      <nav className="island-mobile-nav" aria-label="Navegación móvil">
        {mobileTabs.flatMap(([path, label, icon], index) => {
          const tab = (
            <Link
              to={"/" + path}
              key={path}
              aria-current={mobileSections[page] === path ? "page" : undefined}
            >
              <Icon name={icon} />
              <span className="rail-label">{label}</span>
              {path === "amigos" && socialPendingCount > 0 ? (
                <span className="social-nav-badge" aria-label={`${socialPendingCount} pendientes`}>
                  {socialPendingCount}
                </span>
              ) : null}
            </Link>
          );
          return index === 1
            ? [
                tab,
                <button
                  key="quick-actions"
                  type="button"
                  className="island-mobile-nav__add"
                  aria-label="Acciones rápidas"
                  aria-haspopup="dialog"
                  onClick={(event) => {
                    event.currentTarget.focus(); // Safari no enfoca botones al pulsar: el foco debe poder volver aquí
                    setActionsOpen(true);
                  }}
                >
                  <Icon name="crear" />
                </button>,
              ]
            : [tab];
        })}
      </nav>
      <BottomSheet
        open={actionsOpen}
        onClose={() => setActionsOpen(false)}
        title="Acciones rápidas"
        closeLabel="Cerrar acciones"
        className="quick-actions-sheet"
      >
        <ul className="quick-actions">
          {quickActions.map(([to, label, text, icon]) => (
            <li key={to}>
              <Link to={to} onClick={() => setActionsOpen(false)}>
                <span className="quick-actions__icon" aria-hidden="true">
                  <Icon name={icon} />
                </span>
                <span>
                  <strong>{label}</strong>
                  <small>{text}</small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </BottomSheet>
      {activeNudgeAlert && typeof document !== "undefined"
        ? createPortal(
            <aside
              className="card qc-nudge-floating-toast"
              role="status"
              aria-live="polite"
            >
              <div className="qc-nudge-toast-head">
                <span className="social-mini-avatar">
                  {activeNudgeAlert.senderAvatarDataUrl ? (
                    <img src={activeNudgeAlert.senderAvatarDataUrl} alt="" />
                  ) : (
                    activeNudgeAlert.senderName.slice(0, 2).toUpperCase()
                  )}
                </span>
                <div>
                  <strong>💪 ¡{activeNudgeAlert.senderName} te envió ánimo!</strong>
                  <p>{activeNudgeAlert.message}</p>
                </div>
              </div>
              <div className="qc-nudge-toast-actions">
                <button
                  type="button"
                  className="button primary"
                  onClick={() => {
                    dismissNudgeAlert(false);
                    navigate("/amigos");
                  }}
                >
                  Ver en Amigos
                </button>
                <button
                  type="button"
                  className="button"
                  onClick={() => dismissNudgeAlert(false)}
                >
                  Entendido
                </button>
              </div>
            </aside>,
            document.body,
          )
        : null}
    </div>
  );
}
