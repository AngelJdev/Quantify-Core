import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useDemo } from "@/app/DemoProvider";
import { apiAdminOverview } from "@/shared/api/client";

export function AdminPage() {
  const { state } = useDemo();
  const isAdmin = state.profile.roles?.includes("admin");
  const [overview, setOverview] = useState<Awaited<ReturnType<typeof apiAdminOverview>>>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function refresh() {
    setLoading(true); setError("");
    try { setOverview(await apiAdminOverview()); }
    catch { setOverview(undefined); setError("No pudimos consultar el resumen. Comprueba tu sesión y vuelve a intentar."); }
    finally { setLoading(false); }
  }
  useEffect(() => { if (isAdmin) void refresh(); }, [isAdmin]);
  if (!isAdmin) return <Navigate to="/hoy" replace />;
  return <div className="dashboard-islands">
    <section className="island-card routine-panel">
      <div className="section-heading"><div><p className="eyebrow">EQUIPO QUANTIFY</p><h2>Centro de operaciones</h2></div>
        <button className="button secondary" disabled={loading} onClick={() => void refresh()}>{loading ? "Actualizando…" : "Actualizar"}</button></div>
      <p>Una vista compartida para revisar el estado de la plataforma y preparar la exposición.</p>
      {error && <p role="alert" className="form-note">{error}</p>}
      <div className="dashboard-kpis" aria-busy={loading}>
        <article className="dashboard-kpi island-card"><p>Perfiles registrados</p><strong>{overview?.profileCount ?? "—"}</strong><small>Perfiles de negocio en este entorno</small></article>
        <article className="dashboard-kpi island-card"><p>Perfiles habilitados</p><strong>{overview?.enabledProfileCount ?? "—"}</strong><small>Estado activo; no indica usuarios conectados</small></article>
        <article className="dashboard-kpi island-card"><p>Tu acceso</p><strong>Admin</strong><small>Rol verificado por la API</small></article>
      </div>
      {overview && <p className="caption">Consulta: {new Date(overview.sampledAt).toLocaleString("es-MX")}</p>}
    </section>
    <section className="dashboard-bottom">
      <a className="island-card dashboard-feature" href="http://localhost:3300/d/core-local?kiosk" target="_blank" rel="noreferrer"><h2>Pulso en vivo ↗</h2><p>Usuarios activos, tráfico, errores y velocidad de respuesta en Grafana.</p><span>Abrir monitor</span></a>
      <a className="island-card dashboard-feature" href="http://localhost:5173/instalar"><h2>Revisión PWA</h2><p>Comprueba la instalación y el estado de conexión antes de presentar.</p><span>Revisar instalación →</span></a>
      <article className="island-card dashboard-feature"><h2>Privacidad del equipo</h2><p>Este panel presenta conteos agregados. Cada integrante conserva sus hábitos, historial y datos personales en su propio espacio.</p></article>
    </section>
  </div>;
}
