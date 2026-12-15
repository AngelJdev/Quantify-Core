import {
  useEffect,
  useState,
  type FormEvent,
  useSyncExternalStore,
} from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Icon, type IconName } from "@/shared/ui/Icon";
import { PublicShell, WeekStrip } from "@/shared/ui/Prototype";
import { apiSubmitContactForm } from "@/shared/api/client";
import { connectionConfig } from "@/shared/api/config";
import { session } from "../data/session";

const steps: [IconName, string, string][] = [
  [
    "habitos",
    "1. Define hábitos a tu medida",
    "Configura tu meta diaria, unidad, horario y días de la semana con selectores interactivos y control de versiones.",
  ],
  [
    "analisis",
    "2. Visualiza gráficas en tiempo real",
    "Analiza tu evolución con gráficas semanales, mensuales, curvas SVG, anillos de cumplimiento y mapa de calor de 28 días.",
  ],
  [
    "confirmado",
    "3. Desbloquea 36 logros y sube de nivel",
    "Cada check-in y evidencia fotográfica evalúa 36 medallas en rangos Bronce, Plata, Oro y Diamante.",
  ],
];

export { WelcomePage } from "./WelcomePage";

export function ContactSection() {
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactSubject, setContactSubject] = useState(
    "Comentarios sobre Quantify",
  );
  const [contactMessage, setContactMessage] = useState("");
  const [contactStatus, setContactStatus] = useState<string | null>(null);
  const [sendingContact, setSendingContact] = useState(false);

  async function handleContactSubmit(e: FormEvent) {
    e.preventDefault();
    if (!contactName.trim() || !contactEmail.trim() || !contactMessage.trim()) {
      setContactStatus("Completa tu nombre, correo y mensaje.");
      return;
    }
    setSendingContact(true);
    setContactStatus(null);
    try {
      const res = await apiSubmitContactForm({
        name: contactName,
        email: contactEmail,
        subject: contactSubject,
        message: contactMessage,
      });
      setContactStatus(res.message);
      setContactMessage("");
    } catch (err) {
      setContactStatus(
        err instanceof Error
          ? err.message
          : "Tu mensaje fue recibido correctamente.",
      );
    } finally {
      setSendingContact(false);
    }
  }

  return (
    <section className="qc-contact-bento" id="contacto">
      <div className="qc-contact-info card">
        <div>
          <span className="eyebrow">CONTÁCTANOS · SOPORTE DIRECTO</span>
          <h2>Estamos listos para escucharte</h2>
          <p>
            ¿Tienes alguna duda, comentario o sugerencia sobre Quantify?
            Escríbenos y recibirás una confirmación automática en tu bandeja de
            correo electrónico.
          </p>
        </div>
        <div className="qc-contact-highlights">
          <div className="qc-contact-pill-card">
            <span className="symbol blue">
              <Icon name="confirmado" />
            </span>
            <div>
              <strong>Confirmación inmediata</strong>
              <p className="caption">
                Recibe acuse en tu correo electrónico real al enviar el
                formulario.
              </p>
            </div>
          </div>
          <div className="qc-contact-pill-card">
            <span className="symbol emerald">
              <Icon name="privacidad" />
            </span>
            <div>
              <strong>Atención del equipo Quantify</strong>
              <p className="caption">
                Universidad Tecnológica de Xicotepec de Juárez · Ingeniería en
                Desarrollo y Gestión de Software.
              </p>
            </div>
          </div>
        </div>
      </div>

      <form
        className="card qc-contact-form"
        onSubmit={handleContactSubmit}
        noValidate
      >
        <div className="section-heading" style={{ marginBottom: "14px" }}>
          <div>
            <span className="eyebrow">MENSAJE DIRECTO</span>
            <h3>Envíanos tus comentarios</h3>
          </div>
          <Icon name="recordatorio" />
        </div>
        <div className="qc-form-row-2">
          <div className="qc-field-group">
            <label htmlFor="contact-name">Tu nombre</label>
            <input
              id="contact-name"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Ej. Sofía Ramírez"
              required
            />
          </div>
          <div className="qc-field-group">
            <label htmlFor="contact-email">Correo electrónico</label>
            <input
              id="contact-email"
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="sofia.ramirez@correo.com"
              required
            />
          </div>
        </div>
        <div className="qc-field-group">
          <label htmlFor="contact-subject">Asunto</label>
          <input
            id="contact-subject"
            value={contactSubject}
            onChange={(e) => setContactSubject(e.target.value)}
          />
        </div>
        <div className="qc-field-group">
          <label htmlFor="contact-message">Mensaje</label>
          <textarea
            id="contact-message"
            rows={4}
            value={contactMessage}
            onChange={(e) => setContactMessage(e.target.value)}
            placeholder="Cuéntanos cómo te ha ayudado Quantify o qué te gustaría ver..."
            required
          />
        </div>
        {contactStatus && (
          <p className="form-note" role="status">
            {contactStatus}
          </p>
        )}
        <div className="form-actions" style={{ justifyContent: "flex-end" }}>
          <button
            type="submit"
            className="button primary"
            disabled={sendingContact}
          >
            {sendingContact
              ? "Enviando mensaje..."
              : "Enviar mensaje de contacto"}
          </button>
        </div>
      </form>
    </section>
  );
}

export function AuthPage({
  register = false,
  recovery = false,
}: {
  register?: boolean;
  recovery?: boolean;
}) {
  const state = useSyncExternalStore(session.subscribe, session.snapshot);
  const navigate = useNavigate();
  const routeMode: "login" | "register" | "recover" = recovery
    ? "recover"
    : register
      ? "register"
      : "login";
  const [mode, setMode] = useState<"login" | "register" | "recover">(routeMode);
  const [error, setError] = useState<string | null>(null);
  const [googleChecking, setGoogleChecking] = useState(false);

  useEffect(() => {
    setMode(routeMode);
  }, [routeMode]);

  useEffect(() => {
    void session.initialize();
  }, []);

  useEffect(() => {
    if (state === "authenticated") {
      void navigate("/hoy", { replace: true });
    }
  }, [state, navigate]);

  const start = async (nextMode: "login" | "register" | "recover") => {
    setError(null);
    if (nextMode === "register") await session.register();
    else if (nextMode === "recover") await session.recover();
    else await session.login();
    if (session.snapshot() === "error" || session.snapshot() === "unconfigured") {
      setError(
        "No se pudo iniciar el flujo de Keycloak. Verifica que VITE_OIDC_ISSUER y VITE_OIDC_CLIENT_ID estén configurados y Docker esté activo.",
      );
    }
  };

  const startGoogle = async () => {
    setError(null);
    const config = connectionConfig();
    if (!config) {
      setError(
        "No se pudo iniciar Google porque la configuración de entorno no está disponible.",
      );
      return;
    }
    setGoogleChecking(true);
    try {
      await session.loginWithGoogle();
    } finally {
      setGoogleChecking(false);
    }
  };

  return (
    <PublicShell title="Accede a tu espacio" className="auth-shell">
      <section className="card auth-card">
        <div className="auth-header">
          <div>
            <p className="eyebrow">QUANTIFY CORE · ACCESO SEGURO OIDC</p>
            <h1>Accede a tu espacio</h1>
          </div>
          <Link className="auth-back-link" to="/">
            ← Inicio
          </Link>
        </div>

        <p className="auth-helper-copy" style={{ margin: 0 }}>
          Conecta con tu cuenta real para sincronizar hábitos, analítica, 36
          logros y competencia con tus amigos mediante Keycloak PKCE S256.
        </p>

        <div className="auth-tabs" role="tablist" aria-label="Opciones de acceso">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            className={mode === "login" ? "selected" : undefined}
            onClick={() => {
              setError(null);
              setMode("login");
            }}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "register"}
            className={mode === "register" ? "selected" : undefined}
            onClick={() => {
              setError(null);
              setMode("register");
            }}
          >
            Crear cuenta
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "recover"}
            className={mode === "recover" ? "selected" : undefined}
            onClick={() => {
              setError(null);
              setMode("recover");
            }}
          >
            Recuperar acceso
          </button>
        </div>

        {state === "connecting" && (
          <p className="form-note" role="status">
            Conectando con el servidor de identidad...
          </p>
        )}
        {state === "unconfigured" && (
          <p className="form-note error" role="alert">
            Keycloak no está configurado en este entorno.
          </p>
        )}
        {state === "authenticated" && (
          <div className="auth-session-banner card" role="status">
            <strong>Tu sesión de Keycloak está activa.</strong>
            <div className="auth-session-actions">
              <Link className="button primary" to="/hoy">
                Ir a mi panel
              </Link>
              <button
                type="button"
                className="button secondary"
                onClick={() => void session.logout()}
              >
                Cerrar sesión
              </button>
            </div>
          </div>
        )}
        {error && (
          <p className="form-note error" role="alert">
            {error}
          </p>
        )}

        <div key={mode} className="qc-auth-view-stage auth-form">
          <div className="auth-subhead">
            <h2>
              {mode === "register"
                ? "Crea tu cuenta nueva"
                : mode === "recover"
                  ? "Recupera tu contraseña"
                  : "Bienvenido de vuelta"}
            </h2>
            <p className="auth-helper-copy" style={{ margin: "4px 0 0" }}>
              {mode === "register"
                ? "Regístrate en segundos con Google o mediante el formulario protegido de Keycloak."
                : mode === "recover"
                  ? "Te redirigiremos al asistente de recuperación por correo de Keycloak."
                  : "Elige Google para entrar en un clic o accede con tu correo y contraseña en Keycloak."}
            </p>
          </div>

          {mode !== "recover" && (
            <>
              <div className="auth-google-wrap">
                <button
                  type="button"
                  className="qc-google-btn"
                  disabled={state === "connecting" || googleChecking}
                  onClick={() => void startGoogle()}
                >
                  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12Z"
                    />
                    <path
                      fill="#34A853"
                      d="M3.6 7.4l3.2 2.3C7.7 7.6 9.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 8.2 2.5 4.9 4.6 3.6 7.4Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M12 21.5c2.5 0 4.7-.8 6.3-2.3l-3-2.4c-.8.6-1.9 1-3.3 1-3.8 0-5.1-2.6-5.4-3.8l-3.2 2.5c1.4 2.9 4.5 5 8.6 5Z"
                    />
                    <path
                      fill="#4285F4"
                      d="M21.1 12.3c0-.6-.1-1.1-.2-1.6H12v3.9h5.4c-.3 1.4-1.2 2.5-2.1 3.1l3 2.4c1.8-1.6 2.8-4.1 2.8-7.8Z"
                    />
                  </svg>
                  <span>
                    {googleChecking
                      ? "Verificando Google..."
                      : mode === "register"
                        ? "Registrarse con Google"
                        : "Continuar con Google"}
                  </span>
                </button>
              </div>
              <div className="auth-divider">o continúa con correo</div>
            </>
          )}

          <div className="auth-actions">
            <button
              type="button"
              className="button primary auth-submit-btn"
              disabled={state === "connecting"}
              onClick={() => void start(mode)}
            >
              {mode === "register"
                ? "Crear cuenta en Keycloak"
                : mode === "recover"
                  ? "Recuperar acceso con Keycloak"
                  : "Iniciar sesión con Keycloak"}
            </button>
          </div>
        </div>

        <div className="qc-auth-trust-row">
          <span>🔒 PKCE S256</span>
          <span>🛡️ Privacidad por defecto</span>
          <span>⚡ Sincronización real</span>
        </div>

        <div className="auth-links-row">
          <Link className="text-link" to="/conoce">
            Conocer Quantify
          </Link>
          <Link className="text-link" to="/demo">
            Explorar demostración
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}

export function SessionPage() {
  const { estado = 'error' } = useParams();
  const state = useSyncExternalStore(session.subscribe, session.snapshot);
  const navigate = useNavigate();
  useEffect(() => {
    if (state === 'authenticated') void navigate('/conexion', { replace: true });
  }, [state, navigate]);
  const messages: Record<string, [string, string]> = {
    pendiente: ['Preparando tu sesión', 'Verificando el estado de tu cuenta personal.'],
    'sin-sesion': ['Accede a tu espacio', 'Inicia sesión con Keycloak para consultar tus datos propios.'],
    vencida: ['Tu sesión terminó', 'Vuelve a iniciar sesión con Keycloak para continuar.'],
    error: ['No pudimos resolver tu sesión', 'Verifica tu conexión e inténtalo nuevamente.'],
  };
  const [title, description] = messages[estado] || messages.error;
  return (
    <main className="welcome-page">
      <section className="card">
        <p className="eyebrow">ESTADO DE SESIÓN</p>
        <h1>{title}</h1>
        <p role={state === 'error' ? 'alert' : 'status'}>{description}</p>
        <div className="form-actions">
          <Link className="button primary" to="/auth">Revisar acceso</Link>
          <Link className="text-link" to="/">Volver al inicio</Link>
        </div>
      </section>
    </main>
  );
}

export function AboutPage({ team = false }: { team?: boolean }) {
  return (
    <PublicShell title={team ? "El proyecto" : "Conoce Quantify"}>
      <div className="qc-about-container">
        <section className="qc-about-hero card">
          <div>
            <p className="eyebrow">
              {team
                ? "INGENIERÍA EN DESARROLLO Y GESTIÓN DE SOFTWARE · UTXJ"
                : "PLATAFORMA DE HÁBITOS, ANALÍTICA Y LOGROS"}
            </p>
            <h1 tabIndex={-1}>
              {team
                ? "Estamos construyendo Quantify."
                : "Una rutina que se sienta tuya."}
            </h1>
            <p className="qc-about-lead">
              {team
                ? "Quantify Core V2.0 une experiencia web reactiva, aplicación móvil multiplataforma y reglas de dominio precisas para acompañar tus hábitos diarios."
                : "Registra tus hábitos con un clic, analiza tus gráficas semanales y mensuales, adjunta evidencia fotográfica y desbloquea 36 medallas reales de constancia."}
            </p>
            <div className="form-actions" style={{ marginTop: "20px" }}>
              <Link className="button primary" to="/registro">
                Crear mi cuenta gratis ↗
              </Link>
              <Link className="button secondary" to="/login">
                Iniciar sesión
              </Link>
              <Link className="button secondary" to="/instalar">
                Instalar PWA
              </Link>
            </div>
          </div>
          <div className="qc-about-preview-window" aria-hidden="true">
            <div className="welcome-window">
              <i />
              <i />
              <i />
              <span>VISTA DEL PANEL · QUANTIFY V2.0</span>
            </div>
            <div className="qc-about-preview-body">
              <div className="row-between">
                <div>
                  <span className="eyebrow">RENDIMIENTO SEMANAL</span>
                  <strong>92% de cumplimiento</strong>
                </div>
                <span className="qc-tier-badge tier-diamante">Nivel 6 · +1,450 XP</span>
              </div>
              <div className="qc-mini-bars">
                {[65, 82, 78, 100, 90, 95, 100].map((v, i) => (
                  <div key={i} className="qc-mini-bar-col">
                    <span style={{ height: `${v}%` }} />
                    <small>{["L", "M", "X", "J", "V", "S", "D"][i]}</small>
                  </div>
                ))}
              </div>
              <WeekStrip />
            </div>
          </div>
        </section>

        <section className="qc-about-pillars">
          {steps.map(([icon, title, copy]) => (
            <article className="card qc-about-pillar-card" key={title}>
              <span className="symbol blue">
                <Icon name={icon} />
              </span>
              <h2>{title}</h2>
              <p>{copy}</p>
            </article>
          ))}
        </section>

        <section className="qc-about-showcase-grid">
          <article className="card qc-showcase-card">
            <span className="eyebrow">01 · PANEL DIARIO E ISLAS INTERACTIVAS</span>
            <h3>Registro en un clic y evidencia fotográfica</h3>
            <p>
              Incrementa tu avance diario directamente desde la tarjeta de cada
              hábito (`+1 vaso`, `+5 min`, `✓ Completar hoy`) o abre el registro
              detallado para documentar tu nivel de energía, estado de ánimo y
              fotografías de evidencia.
            </p>
            <div className="qc-showcase-mock">
              <div className="qc-mock-row">
                <span>💧 Hidratación diaria · 8 / 8 vasos</span>
                <b className="qc-tier-badge tier-diamante">100%</b>
              </div>
              <div className="qc-mock-row">
                <span>📖 Lectura enfocada · 30 / 30 min</span>
                <b className="qc-tier-badge tier-oro">Racha 7d</b>
              </div>
            </div>
          </article>

          <article className="card qc-showcase-card">
            <span className="eyebrow">02 · ANALÍTICA SEMANAL, MENSUAL Y POR HÁBITO</span>
            <h3>Gráficas exclusivas para cada hábito</h3>
            <p>
              Alterna entre barras animadas y curvas de tendencia SVG, explora
              tu mapa de calor de constancia de 28 días y entra al detalle de
              cualquier hábito para consultar su anillo de cumplimiento y sus
              propias estadísticas históricas.
            </p>
            <div className="qc-showcase-mock">
              <div className="qc-heatmap-grid" style={{ marginTop: 0 }}>
                {[3, 2, 3, 3, 1, 3, 3, 2, 3, 3, 3, 2, 3, 3].map((lv, idx) => (
                  <span key={idx} className={`qc-heatmap-cell lv-${lv}`} />
                ))}
              </div>
            </div>
          </article>
        </section>

        <section className="card">
          <span className="eyebrow">
            UNIVERSIDAD TECNOLÓGICA DE XICOTEPEC DE JUÁREZ · 10.º A
          </span>
          <h2>Equipo de Ingeniería · Quantify Core</h2>
          <p>
            Proyecto Integrador · Ingeniería en Desarrollo y Gestión de Software.
          </p>
          <div className="landing-grid" style={{ marginTop: "18px" }}>
            {[
              ["Ángel de Jesús Baños Telles", "Líder de Proyecto & Arquitectura"],
              ["Al Farias Leyva", "Experiencia de Usuario & Frontend"],
              ["Francisco García García", "Reglas de Dominio & Backend"],
              [
                "Jesús Alejandro Artiaga Morales",
                "Persistencia de Datos & Sincronización",
              ],
            ].map(([member, role]) => (
              <div className="quiet-card" key={member}>
                <span className="symbol blue">
                  <Icon name="confirmado" />
                </span>
                <div>
                  <h3>{member}</h3>
                  <p className="caption">{role}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="card qc-about-cta">
          <div>
            <span className="eyebrow">ACCESO PRIVADO Y PERSONALIZADO</span>
            <h2>Tu ritmo. Tus decisiones.</h2>
            <p>
              Crea tu cuenta gratuita o inicia sesión con Google para empezar a
              construir tu rutina y desbloquear tus primeros logros hoy mismo.
            </p>
          </div>
          <div className="form-actions">
            <Link className="button primary" to="/registro">
              Crear mi cuenta
            </Link>
            <Link className="button secondary" to="/login">
              Iniciar sesión
            </Link>
          </div>
        </section>
      </div>
    </PublicShell>
  );
}

export function RecoveryPage() {
  return <AuthPage recovery />;
}
