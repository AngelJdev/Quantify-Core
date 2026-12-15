import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useDemo, type ProfileState } from "@/app/DemoProvider";
import { useTheme } from "@/app/ThemeProvider";
import { Icon } from "@/shared/ui/Icon";
import { AppearanceControls } from "@/app/appearance/AppearanceControls";
import {
  apiExportData,
  apiGetConsents,
  apiListDataRightsRequests,
  apiRequestDataDeletion,
  apiSetConsent,
  apiUpdateSocialProfile,
  resizeImageToDataUrl,
} from "@/shared/api/client";
import type { ConsentRecord, DataRightsRequestRecord } from "@/shared/api/schema";
import type { ConsentPurpose } from "@/shared/api/ports";
import { evaluateAllAchievements } from "@/features/achievements/data/achievements";
import { BANNER_PRESETS, getBannerStyle } from "@/features/social/data/banners";
import "./profile-mobile.css";
import {
  activatePushNotifications,
  cancelPushSubscription,
  getPushSubscriptionJson,
  getPushStatus,
  shareHabitProgress,
  showPwaNotification,
  triggerHapticFeedback,
  type PushSubscriptionStatus,
} from "@/app/pwa/deviceApis";


export function ProfilePage() {
  const {
      state,
      habits,
      dispatch,
      updateProfilePreferences,
      endSession,
      refreshSocialBadge,
    } = useDemo(),
    { dark, setDark } = useTheme(),
    navigate = useNavigate(),
    [params, setParams] = useSearchParams();
  const tab = ["Perfil", "Apariencia", "Privacidad", "Dispositivos"].includes(
    params.get("seccion") || "",
  )
    ? params.get("seccion")!
    : "Perfil";
  const [message, setMessage] = useState("");
  const [reminders, setReminders] = useState(true),
    [summary, setSummary] = useState(true),
    [achievementsAlerts, setAchievementsAlerts] = useState(true);
  const [deviceName, setDeviceName] = useState("Galaxy Watch 6 · Wear OS");
  const [pairingCode, setPairingCode] = useState("QC-2026");
  const [avatarPreview, setAvatarPreview] = useState<string | undefined>(
    state.profile.avatarDataUrl,
  );
  const [bannerPreset, setBannerPreset] = useState<string>(
    state.profile.bannerPreset || "aurora-obsidian",
  );
  const [bannerCustomUrl, setBannerCustomUrl] = useState<string | undefined>(
    state.profile.bannerCustomUrl,
  );
  const [showcaseBadges, setShowcaseBadges] = useState<
    Array<{ id: string; title: string; icon: string }>
  >(state.profile.showcaseBadges || []);
  const [socialSaving, setSocialSaving] = useState(false);
  const profileBadgesSummary = useMemo(
    () => evaluateAllAchievements(state, habits),
    [state, habits],
  );
  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [rightsRequests, setRightsRequests] = useState<DataRightsRequestRecord[]>([]);
  const [privacyError, setPrivacyError] = useState<string | null>(null);
  const [privacyLoading, setPrivacyLoading] = useState(false);
  const [privacySaving, setPrivacySaving] = useState(false);
  const [deletionReason, setDeletionReason] = useState("");
  const sessionSubject = state.session?.subject;

  useEffect(() => {
    if (!sessionSubject) return;
    const controller = new AbortController();
    setPrivacyLoading(true);
    setPrivacyError(null);
    void Promise.all([
      apiGetConsents(controller.signal),
      apiListDataRightsRequests(controller.signal),
    ])
      .then(([consentResponse, requestResponse]) => {
        if (controller.signal.aborted) return;
        setConsents(consentResponse.items);
        setRightsRequests(requestResponse.items);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setPrivacyError(cause instanceof Error ? cause.message : "No se pudieron cargar los datos de privacidad.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setPrivacyLoading(false);
      });
    return () => controller.abort();
  }, [sessionSubject]);

  async function refreshRightsRequests() {
    const response = await apiListDataRightsRequests();
    setRightsRequests(response.items);
  }

  async function changeConsent(purpose: ConsentPurpose, granted: boolean) {
    setPrivacySaving(true);
    setPrivacyError(null);
    setMessage("");
    try {
      const saved = await apiSetConsent(purpose, granted);
      setConsents((current) => [
        saved,
        ...current.filter((record) => record.purpose !== purpose),
      ]);
      dispatch({ type: "consent", consent: { ...state.consent, [purpose]: granted } });
      setMessage(`Consentimiento ${purpose} ${granted ? "otorgado" : "revocado"} (version ${saved.version}).`);
    } catch (cause) {
      setPrivacyError(cause instanceof Error ? cause.message : "No se pudo actualizar el consentimiento.");
    } finally {
      setPrivacySaving(false);
    }
  }
  const [pushStatus, setPushStatus] = useState<PushSubscriptionStatus>(() => ({
    supported: typeof window !== "undefined" && "Notification" in window,
    permission:
      typeof window !== "undefined" && "Notification" in window
        ? Notification.permission
        : "unsupported",
    subscribed: false,
    mode: "sw-local-notification",
  }));

  useEffect(() => {
    let active = true;
    void getPushStatus().then((st) => {
      if (active) setPushStatus(st);
    });
    return () => {
      active = false;
    };
  }, [tab]);

  const achievementsSummary = useMemo(
    () => evaluateAllAchievements(state, habits),
    [state, habits],
  );

  async function handleAvatarUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageToDataUrl(file, 260, 0.8);
      setAvatarPreview(dataUrl);
      await updateProfilePreferences({ avatarDataUrl: dataUrl });
      setMessage("Fotografía de perfil actualizada correctamente.");
    } catch (err) {
      setMessage(
        err instanceof Error
          ? err.message
          : "No se pudo procesar la fotografía.",
      );
    }
  }

  async function handleExportData() {
    setPrivacySaving(true);
    setPrivacyError(null);
    setMessage("");
    try {
      const result = await apiExportData();
      if (result.status !== "ready" || !result.data) {
        setMessage(`Solicitud de exportacion ${result.status}; referencia ${result.requestId}.`);
      } else {
        const blob = new Blob([JSON.stringify(result.data, null, 2)], {
          type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `quantify-datos-${new Date().toISOString().slice(0, 10)}.json`;
        anchor.click();
        URL.revokeObjectURL(url);
        setMessage(`Exportacion confirmada por API (${result.requestId}).`);
      }
      try {
        await refreshRightsRequests();
      } catch (cause) {
        setPrivacyError(`La solicitud de exportacion se registro, pero no se pudo actualizar la lista: ${cause instanceof Error ? cause.message : "error desconocido"}`);
      }
    } catch (cause) {
      setPrivacyError(cause instanceof Error ? cause.message : "No se pudo solicitar la exportacion.");
    } finally {
      setPrivacySaving(false);
    }
  }

  async function handleDeletionRequest() {
    if (deletionReason.trim().length < 4) {
      setPrivacyError("Describe el motivo de la solicitud (al menos 4 caracteres).");
      return;
    }
    setPrivacySaving(true);
    setPrivacyError(null);
    setMessage("");
    try {
      const request = await apiRequestDataDeletion(deletionReason.trim());
      setDeletionReason("");
      setMessage(`Solicitud de eliminacion registrada como ${request.status} (${request.requestId}). Los datos no se borran automaticamente.`);
      try {
        await refreshRightsRequests();
      } catch (cause) {
        setPrivacyError(`La solicitud de eliminacion se registro, pero no se pudo actualizar la lista: ${cause instanceof Error ? cause.message : "error desconocido"}`);
      }
    } catch (cause) {
      setPrivacyError(cause instanceof Error ? cause.message : "No se pudo registrar la solicitud de eliminacion.");
    } finally {
      setPrivacySaving(false);
    }
  }

  return (
    <>
      <div
        className="tabs settings-tabs"
        role="group"
        aria-label="Secciones de ajustes"
      >
        {["Perfil", "Apariencia", "Privacidad", "Dispositivos"].map((t) => (
          <button
            key={t}
            className={t === tab ? "selected" : ""}
            aria-pressed={t === tab}
            onClick={() => {
              setParams({ seccion: t });
              setMessage("");
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {message && (
        <p role="status" className="form-note">
          {message}
        </p>
      )}
      {tab === "Perfil" && (
        <div className="two-columns">
          <form
            className="card form-card"
            onSubmit={async (e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              await updateProfilePreferences({
                displayName: String(data.get("displayName")).trim(),
                timeZone: String(data.get("timeZone")),
                bio: String(data.get("bio") || "").trim(),
                occupation: String(data.get("occupation") || "").trim(),
                institution: String(data.get("institution") || "").trim(),
                phone: String(data.get("phone") || "").trim(),
                avatarDataUrl: avatarPreview,
              });
              setMessage("Tus datos de perfil se han guardado correctamente.");
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "1rem",
                marginBottom: "1rem",
              }}
            >
              {avatarPreview ? (
                <img
                  src={avatarPreview}
                  alt="Foto de perfil"
                  className="profile-avatar-large"
                />
              ) : (
                <span className="symbol large blue">
                  <Icon name="ajustes" />
                </span>
              )}
              <div>
                <h2>Tu perfil personal</h2>
                <p className="caption">
                  {state.session
                    ? `${state.session.email} · Nivel ${achievementsSummary.level} (${achievementsSummary.levelTitle})`
                    : "Personaliza tu nombre, fotografía y zona horaria."}
                </p>
              </div>
            </div>

            <label htmlFor="profile-avatar-input">
              Subir fotografía de perfil (PNG, JPG, WEBP)
            </label>
            <input
              id="profile-avatar-input"
              type="file"
              accept="image/*"
              onChange={(e) => void handleAvatarUpload(e)}
            />

            <label>
              Nombre para mostrar
              <input
                name="displayName"
                defaultValue={state.profile.displayName}
                required
                maxLength={80}
              />
            </label>
            <label>
              Biografía / Meta personal
              <textarea
                name="bio"
                rows={2}
                defaultValue={
                  state.profile.bio ||
                  "Construyendo hábitos sostenibles un día a la vez."
                }
                maxLength={200}
              />
            </label>
            <div className="form-grid">
              <label>
                Ocupación / Área
                <input
                  name="occupation"
                  defaultValue={
                    state.profile.occupation ||
                    "Ingeniería en Desarrollo y Gestión de Software"
                  }
                  maxLength={80}
                />
              </label>
              <label>
                Institución / Organización
                <input
                  name="institution"
                  defaultValue={
                    state.profile.institution ||
                    "Universidad Tecnológica de Xicotepec de Juárez"
                  }
                  maxLength={80}
                />
              </label>
            </div>
            <div className="form-grid">
              <label>
                Teléfono de contacto
                <input
                  name="phone"
                  defaultValue={state.profile.phone || ""}
                  placeholder="+52 764 000 0000"
                  maxLength={30}
                />
              </label>
              <label>
                Zona horaria
                <select name="timeZone" defaultValue={state.profile.timeZone}>
                  <option value="America/Mexico_City">
                    America/Mexico_City
                  </option>
                  <option value="America/Bogota">America/Bogota</option>
                  <option value="Europe/Madrid">Europe/Madrid</option>
                  <option value="UTC">UTC</option>
                </select>
              </label>
            </div>
            <p className="caption">
              Cambiar el perfil no mueve la zona ni las fechas cerradas de
              hábitos anteriores.
            </p>
            <button className="button primary">Previsualizar cambios</button>
          </form>

          <div className="stack">
            <section className="card">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">PROGRESO DE CUENTA</span>
                  <h2>Nivel {achievementsSummary.level} · {achievementsSummary.levelTitle}</h2>
                </div>
                <span className="symbol emerald">
                  <Icon name="confirmado" />
                </span>
              </div>
              <p className="caption">
                Has desbloqueado{" "}
                <strong>{achievementsSummary.unlockedCount}</strong> de{" "}
                <strong>{achievementsSummary.totalCount}</strong> logros y
                acumulado <strong>{achievementsSummary.totalPoints} XP</strong>.
              </p>
              <div className="progress-track" style={{ margin: "0.75rem 0" }}>
                <span
                  className="qc-animated-progress-bar"
                  style={{ width: `${achievementsSummary.nextLevelPct}%` }}
                />
              </div>
              <div className="form-actions">
                <Link className="button secondary" to="/logros">
                  Ver mis 36 medallas →
                </Link>
              </div>
            </section>

            <section className="card">
              <h2>Notificaciones y sesión</h2>
              <Switch
                title="Recordatorios diarios de hábitos"
                value={reminders}
                onChange={setReminders}
              />
              <Switch
                title="Avisos al desbloquear nuevos logros"
                value={achievementsAlerts}
                onChange={setAchievementsAlerts}
              />
              <Switch
                title="Resumen semanal de constancia"
                value={summary}
                onChange={setSummary}
              />
              <div className="account-status-box">
                <div>
                  <strong>
                    {state.session
                      ? `Cuenta verificada (${state.session.email})`
                      : "Modo de exploración activo"}
                  </strong>
                  <p className="caption" style={{ margin: "0.2rem 0 0" }}>
                    {state.session
                      ? "Tus hábitos, evidencias y medallas están protegidos en tu cuenta."
                      : "Inicia sesión cuando quieras para guardar tu progreso en tu cuenta."}
                  </p>
                </div>
                {state.session ? (
                  <button
                    type="button"
                    className="sidebar-logout-btn"
                    style={{ width: "auto", padding: "0.55rem 1.1rem" }}
                    onClick={async () => {
                      await endSession();
                      navigate("/auth", { replace: true });
                    }}
                  >
                    <Icon name="cancelar" />
                    <span>Cerrar sesión</span>
                  </button>
                ) : (
                  <Link className="button primary" to="/auth">
                    Iniciar sesión
                  </Link>
                )}
              </div>
            </section>

            <section className="card" style={{ marginTop: "1rem" }}>
              <div className="social-section-head">
                <div>
                  <h3>Banner, medallas y tarjeta social</h3>
                  <p className="field-hint">
                    Personaliza cómo te ven tus amigos en el muro, el ranking y
                    al abrir tu perfil.
                  </p>
                </div>
                <Link to="/amigos" className="button">
                  Ir a Amigos
                </Link>
              </div>

              <div
                className="social-hero-banner"
                style={{
                  ...getBannerStyle(bannerPreset, bannerCustomUrl),
                  borderRadius: "14px",
                  marginTop: "0.75rem",
                  minHeight: "110px",
                }}
              >
                <div className="social-hero-banner-actions">
                  {state.profile.friendCode ? (
                    <span className="social-code-pill">
                      Código: <strong>{state.profile.friendCode}</strong>
                    </span>
                  ) : null}
                  <span className="social-code-pill">
                    🔥 Mejor racha: {state.profile.bestStreak ?? 0} días
                  </span>
                </div>
              </div>

              <div style={{ marginTop: "1rem" }}>
                <span className="field-hint">Estilo de banner</span>
                <div className="profile-banner-picker">
                  {BANNER_PRESETS.map((preset) => {
                    const active = bannerPreset === preset.id && !bannerCustomUrl;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        className={
                          active
                            ? "profile-banner-option active"
                            : "profile-banner-option"
                        }
                        onClick={() => {
                          setBannerPreset(preset.id);
                          setBannerCustomUrl(undefined);
                        }}
                      >
                        <span
                          className="profile-banner-swatch"
                          style={{ backgroundImage: preset.gradient }}
                        />
                        <span>{preset.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ marginTop: "1rem" }}>
                <label htmlFor="profile-banner-upload">
                  O sube un banner personalizado (imagen)
                </label>
                <div style={{ display: "flex", gap: "10px", alignItems: "center", marginTop: "6px" }}>
                  <input
                    id="profile-banner-upload"
                    type="file"
                    accept="image/*"
                    onChange={async (e: ChangeEvent<HTMLInputElement>) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const resized = await resizeImageToDataUrl(file, 900, 0.76);
                        setBannerCustomUrl(resized);
                        setMessage("Vista previa de banner lista. Guarda para aplicar.");
                      } catch (err) {
                        setMessage(
                          err instanceof Error
                            ? err.message
                            : "No se pudo procesar la imagen de banner.",
                        );
                      }
                    }}
                  />
                  {bannerCustomUrl ? (
                    <button
                      type="button"
                      className="button"
                      onClick={() => setBannerCustomUrl(undefined)}
                    >
                      Quitar imagen
                    </button>
                  ) : null}
                </div>
              </div>

              <div style={{ marginTop: "1rem" }}>
                <span className="field-hint">
                  Medallas destacadas en tu perfil ({showcaseBadges.length}/4)
                </span>
                <div className="profile-badges-picker">
                  {profileBadgesSummary.items
                    .filter((a) => a.unlocked)
                    .map((ach) => {
                      const selected = showcaseBadges.some((b) => b.id === ach.id);
                      return (
                        <button
                          key={ach.id}
                          type="button"
                          className={
                            selected
                              ? "profile-badge-toggle active"
                              : "profile-badge-toggle"
                          }
                          aria-pressed={selected}
                          onClick={() => {
                            setShowcaseBadges((prev) => {
                              if (prev.some((b) => b.id === ach.id)) {
                                return prev.filter((b) => b.id !== ach.id);
                              }
                              if (prev.length >= 4) {
                                return [
                                  ...prev.slice(1),
                                  { id: ach.id, title: ach.title, icon: ach.iconSymbol },
                                ];
                              }
                              return [
                                ...prev,
                                { id: ach.id, title: ach.title, icon: ach.iconSymbol },
                              ];
                            });
                          }}
                        >
                          <span>{ach.iconSymbol}</span>
                          <span>{ach.title}</span>
                        </button>
                      );
                    })}
                  {profileBadgesSummary.items.every((a) => !a.unlocked) ? (
                    <p className="field-hint">
                      Completa hábitos para desbloquear medallas y destacarlas aquí.
                    </p>
                  ) : null}
                </div>
              </div>

              <div style={{ marginTop: "1rem", display: "flex", justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="button primary"
                  disabled={socialSaving}
                  onClick={async () => {
                    setSocialSaving(true);
                    setMessage("");
                    try {
                      await updateProfilePreferences({
                        bannerPreset,
                        bannerCustomUrl: bannerCustomUrl ?? "",
                        showcaseBadges,
                        bestStreak: state.profile.bestStreak ?? 0,
                      });
                      if (state.session) {
                        await apiUpdateSocialProfile({
                          displayName: state.profile.displayName,
                          avatarDataUrl:
                            avatarPreview ?? state.profile.avatarDataUrl ?? null,
                          bio: state.profile.bio,
                          bannerPreset,
                          bannerCustomUrl: bannerCustomUrl ?? null,
                          showcaseBadges,
                          bestStreak: state.profile.bestStreak ?? 0,
                          xpTotal: profileBadgesSummary.totalPoints,
                          level: profileBadgesSummary.level,
                        });
                        await refreshSocialBadge();
                      }
                      setMessage("Banner y medallas sociales guardados.");
                    } catch (err) {
                      setMessage(
                        err instanceof Error
                          ? err.message
                          : "No se pudo guardar la personalización social.",
                      );
                    } finally {
                      setSocialSaving(false);
                    }
                  }}
                >
                  {socialSaving ? "Guardando..." : "Guardar personalización social"}
                </button>
              </div>
            </section>
          </div>
        </div>
      )}
      {tab === "Apariencia" && (
        <section className="card form-card appearance-settings">
          <h2>Personalización visual avanzada</h2>
          <p>
            Ajusta el tema, color de acento, densidad de tarjetas y escala
            tipográfica.
          </p>

          <div className="theme-options">
            {[false, true].map((d) => (
              <button
                key={String(d)}
                type="button"
                className={`theme-choice ${d ? "night" : "day"} ${dark === d ? "chosen" : ""}`}
                aria-pressed={dark === d}
                onClick={() => setDark(d)}
              >
                <div className="mini-window" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </div>
                <strong>{d ? "Oscuro (Obsidian)" : "Claro (Pure Mist)"}</strong>
                <Icon name={dark === d ? "confirmado" : "ver"} />
              </button>
            ))}
          </div>
          <AppearanceControls />

          <div className="form-grid" style={{ marginTop: "1.25rem" }}>
            <div>
              <label htmlFor="appearance-accent">Color de acento</label>
              <select
                id="appearance-accent"
                value={state.profile.accentColor || "blue"}
                onChange={(e) => {
                  void updateProfilePreferences({
                    accentColor: e.target
                      .value as ProfileState["accentColor"],
                  });
                  setMessage("Color de acento actualizado en toda la web.");
                }}
              >
                <option value="blue">Laser Blue (#275BC0 · Oficial)</option>
                <option value="emerald">Emerald (#10B981 · Rachas)</option>
                <option value="cyan">Electric Cyan (#0EA5E9)</option>
                <option value="violet">Royal Violet (#7C3AED)</option>
                <option value="amber">Sunset Amber (#D97706)</option>
              </select>
            </div>
            <div>
              <label htmlFor="appearance-density">Densidad de interfaz</label>
              <select
                id="appearance-density"
                value={state.profile.density || "comfortable"}
                onChange={(e) => {
                  void updateProfilePreferences({
                    density: e.target.value as ProfileState["density"],
                  });
                  setMessage("Densidad de interfaz actualizada.");
                }}
              >
                <option value="comfortable">Cómoda (Espaciado amplio)</option>
                <option value="compact">Compacta (Alta densidad)</option>
              </select>
            </div>
          </div>

          <label htmlFor="appearance-font" style={{ marginTop: "1rem" }}>
            Escala tipográfica (Inter)
          </label>
          <select
            id="appearance-font"
            value={state.profile.fontSize || "normal"}
            onChange={(e) => {
              void updateProfilePreferences({
                fontSize: e.target.value as ProfileState["fontSize"],
              });
              setMessage("Tamaño de fuente actualizado.");
            }}
          >
            <option value="normal">Normal (100%)</option>
            <option value="large">Amplia / Lectura accesible (108%)</option>
          </select>

        </section>
      )}
      {tab === "Privacidad" && (
        <section className="card form-card">
          <h2>Tu información, tus decisiones</h2>
          <p>
            Consentimientos versionados y derechos de datos de tu cuenta. Los cambios se guardan en la API.
          </p>
          {privacyLoading && <p role="status">Consultando consentimiento y solicitudes…</p>}
          {privacyError && <p role="alert">{privacyError}</p>}
          {!state.session && <p role="alert">Inicia sesión con Keycloak para administrar privacidad de cuenta.</p>}
          {(["suggestions", "devices"] as const).map((purpose) => {
            const consent = consents.find((record) => record.purpose === purpose);
            return (
              <div className="stack" key={purpose}>
                <Switch
                  title={purpose === "suggestions" ? "Asistente y sugerencias" : "Datos de dispositivos"}
                  value={consent?.granted ?? false}
                  disabled={!state.session || privacySaving || privacyLoading}
                  onChange={(granted) => void changeConsent(purpose, granted)}
                />
                {consent && (
                  <p className="caption">
                    Version {consent.version} · actualizado {new Date(consent.updatedAt).toLocaleString("es-MX")}
                    {consent.revokedAt && ` · revocado ${new Date(consent.revokedAt).toLocaleString("es-MX")}`}
                  </p>
                )}
              </div>
            );
          })}
          <div className="form-actions">
            <button
              type="button"
              className="button primary"
              disabled={!state.session || privacySaving}
              onClick={() => void handleExportData()}
            >
              {privacySaving ? "Procesando…" : "Solicitar y descargar exportación"}
            </button>
          </div>
          <p className="caption">
            El servicio registra la solicitud. Una respuesta degradada se identifica y no genera una copia incompleta.
          </p>
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault();
              void handleDeletionRequest();
            }}
          >
            <label htmlFor="deletion-reason">Motivo para solicitar eliminación</label>
            <textarea
              id="deletion-reason"
              minLength={4}
              value={deletionReason}
              onChange={(event) => setDeletionReason(event.target.value)}
            />
            <button className="button secondary" disabled={!state.session || privacySaving || deletionReason.trim().length < 4}>
              Solicitar eliminación trazable
            </button>
          </form>
          <h3>Solicitudes registradas</h3>
          {rightsRequests.length === 0 && !privacyLoading && <p role="status">No hay solicitudes previas.</p>}
          <ul className="stack">
            {rightsRequests.map((request) => (
              <li key={request.id}>
                <strong>{request.kind === "export" ? "Exportación" : "Eliminación"}</strong>
                {" · "}{request.status} · <time dateTime={request.requestedAt}>{new Date(request.requestedAt).toLocaleString("es-MX")}</time>
                <span className="caption"> · Ref. {request.id}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {tab === "Dispositivos" && (
        <section className="card qc-devices-wide">
          <span className="symbol large blue">
            <Icon name="dispositivo" />
          </span>
          <h2>Un espacio para tus dispositivos</h2>
          <p>
            Vincula fuentes Wear OS autorizadas cuando el consentimiento de
            Datos de dispositivos esté activo en Privacidad.
          </p>

          {(state.devices ?? []).length > 0 && (
            <div className="stack" style={{ margin: "1rem 0" }}>
              {(state.devices ?? []).map((dev) => (
                <div className="card" key={dev.id}>
                  <div className="row-between">
                    <div>
                      <strong>{dev.name}</strong>
                      <p className="caption">
                        {dev.model} · Vinculado: {dev.linkedAt} · Estado:{" "}
                        {dev.status === "connected" ? "Conectado" : "En pausa"}
                      </p>
                    </div>
                    <div className="form-actions">
                      <button
                        type="button"
                        className="button secondary"
                        onClick={() =>
                          dispatch({ type: "device-toggle", id: dev.id })
                        }
                      >
                        {dev.status === "connected" ? "Pausar" : "Reanudar"}
                      </button>
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => {
                          dispatch({ type: "device-remove", id: dev.id });
                          setMessage(`Dispositivo ${dev.name} desvinculado.`);
                        }}
                      >
                        Desvincular
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="form-grid" style={{ marginTop: "1rem" }}>
            <label>
              Nombre del smartwatch
              <input
                value={deviceName}
                onChange={(e) => setDeviceName(e.target.value)}
                maxLength={60}
              />
            </label>
            <label>
              Código de desafío Wear OS
              <input
                value={pairingCode}
                onChange={(e) => setPairingCode(e.target.value)}
                maxLength={20}
              />
            </label>
          </div>

          <div className="form-actions" style={{ marginTop: "1rem" }}>
            <button
              type="button"
              className="button secondary"
              onClick={() => {
                if (!state.consent.devices) {
                  dispatch({
                    type: "consent",
                    consent: { ...state.consent, devices: true },
                  });
                }
                const trimmed = deviceName.trim() || "Wear OS Smartwatch";
                dispatch({
                  type: "device-add",
                  device: {
                    id: crypto.randomUUID(),
                    name: trimmed,
                    model: `Desafío ${pairingCode.trim() || "QC-2026"}`,
                    linkedAt: new Date().toLocaleTimeString("es-MX", {
                      hour: "2-digit",
                      minute: "2-digit",
                    }),
                    status: "connected",
                  },
                });
                setMessage(
                  `Dispositivo "${trimmed}" vinculado con consentimiento activo.`,
                );
              }}
            >
              Revisar vinculación
            </button>
          </div>

          <hr style={{ margin: "1.5rem 0", opacity: 0.16 }} />

          <h3>Notificaciones y funciones del dispositivo</h3>
          <p className="caption">
            Gestiona los permisos del navegador y prueba una alerta local.
            La entrega de recordatorios Push desde el servidor sigue pendiente.
          </p>

          <div className="qc-pwa-status-grid" style={{ marginTop: "1rem" }}>
            <div className="card qc-pwa-card">
              <div className="qc-pwa-card-body">
                <strong>Notificaciones Push</strong>
                <p className="caption">
                  Estado del permiso:{" "}
                  <b>
                    {pushStatus.permission === "granted"
                      ? "Concedido"
                      : pushStatus.permission === "denied"
                        ? "Bloqueado"
                        : pushStatus.permission === "unsupported"
                          ? "No soportado"
                          : "Pendiente"}
                  </b>
                </p>
              </div>
              <div className="qc-card-actions">
                <button
                  type="button"
                  className="button primary"
                  onClick={async () => {
                    try {
                      const next = await activatePushNotifications();
                      setPushStatus(next);
                      await showPwaNotification({
                        title: "Quantify Core · Notificaciones permitidas",
                        body: "Esta es una prueba local de notificaciones en este dispositivo.",
                        url: "/hoy",
                        tag: "quantify-push-ready",
                      });
                      setMessage("Permiso concedido y alerta local solicitada.");
                    } catch (err) {
                      const updated = await getPushStatus();
                      setPushStatus(updated);
                      setMessage(
                        err instanceof Error
                          ? err.message
                          : "No se obtuvo permiso para notificaciones Push en este navegador.",
                      );
                    }
                  }}
                >
                  Activar Push
                </button>
                {pushStatus.mode === "push-manager" && pushStatus.subscribed && (
                  <>
                    <button
                      type="button"
                      className="button secondary"
                      onClick={async () => {
                        try {
                          setPushStatus(await cancelPushSubscription());
                          setMessage("Suscripción Push cancelada en este dispositivo.");
                        } catch (err) {
                          setMessage(err instanceof Error ? err.message : "No se pudo cancelar la suscripción.");
                        }
                      }}
                    >
                      Cancelar suscripción
                    </button>
                  </>
                )}
              </div>
              <details className="qc-demo-tools">
                <summary>Herramientas para demostración</summary>
                <p className="caption">
                  Sirven para presentar las notificaciones. No hacen falta para uso normal.
                </p>
                <div className="qc-card-actions">
                <button
                  type="button"
                  className="button secondary"
                  onClick={async () => {
                    const shown = await showPwaNotification({
                      title: "Recordatorio Quantify Core",
                      body: `Tienes ${habits.filter((h) => h.status === "active").length} hábitos activos por revisar hoy.`,
                      url: "/hoy",
                      tag: "quantify-push-test",
                    });
                    setMessage(
                      shown
                        ? "Notificación local mostrada en este dispositivo."
                        : "Activa primero el permiso de notificaciones.",
                    );
                  }}
                >
                  Probar alerta
                </button>
                  {pushStatus.mode === "push-manager" && pushStatus.subscribed && (
                <button
                  type="button"
                  className="button secondary"
                  onClick={async () => {
                    const json = await getPushSubscriptionJson();
                    try {
                      if (!json) throw new Error("sin suscripción");
                      await navigator.clipboard.writeText(json);
                      setMessage("Suscripción copiada. Solo úsala con el emisor de demostración y no la compartas ni la subas a Git.");
                    } catch {
                      setMessage("No se pudo copiar la suscripción Push.");
                    }
                  }}
                >
                  Copiar suscripción
                </button>
                  )}
                </div>
              </details>
            </div>

            <div className="card qc-pwa-card">
              <div className="qc-pwa-card-body">
                <strong>Compartir y Hardware Web</strong>
                <p className="caption">
                  Web Share API, Vibration API y diagnóstico técnico completo.
                </p>
              </div>
              <div className="qc-card-actions">
                <button
                  type="button"
                  className="button secondary"
                  onClick={async () => {
                    const activeCount = habits.filter(
                      (h) => h.status === "active",
                    ).length;
                    const mode = await shareHabitProgress({
                      title: "Mi avance en Quantify Core",
                      text: `Llevo ${activeCount} hábitos activos y ${achievementsSummary.unlockedCount}/${achievementsSummary.totalCount} logros desbloqueados en Quantify Core.`,
                      url: window.location.origin,
                    });
                    setMessage(
                      mode === "shared"
                        ? "Progreso compartido mediante Web Share API."
                        : mode === "copied"
                          ? "Resumen copiado al portapapeles."
                          : "No fue posible compartir en este dispositivo.",
                    );
                  }}
                >
                  Compartir
                </button>
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => {
                    const ok = triggerHapticFeedback([20, 40, 20]);
                    setMessage(
                      ok
                        ? "Vibración háptica ejecutada."
                        : "Vibration API no disponible en este equipo.",
                    );
                  }}
                >
                  Vibración
                </button>
                <Link className="button secondary" to="/instalar">
                  Diagnóstico PWA →
                </Link>
              </div>
            </div>
          </div>
          {message && (
            <p role="status" className="form-note" style={{ marginTop: "1rem" }}>
              {message}
            </p>
          )}
        </section>
      )}
    </>
  );
}

function Switch({
  title,
  value,
  onChange,
  disabled = false,
}: {
  title: string;
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="setting-row">
      <h3>{title}</h3>
      <button
        className="switch"
        type="button"
        role="switch"
        aria-checked={value}
        aria-label={title}
        disabled={disabled}
        onClick={() => onChange(!value)}
      >
        <span />
      </button>
    </div>
  );
}
