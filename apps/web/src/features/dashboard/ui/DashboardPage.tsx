import { useMemo, useRef, useState } from "react";
import { formatQuantity } from "@/features/habits/data/units";
import { Link } from "react-router-dom";
import { useDemo } from "@/app/DemoProvider";
import { Icon } from "@/shared/ui/Icon";
import { HabitRow } from "@/features/habits/ui/HabitRow";
import { Chart } from "@/features/analytics/ui/Chart";
import {
  FIXTURE_DATE,
  fixtureMetrics,
  weeklyValues,
} from "@/shared/fixtures/demo";
import {
  clampProgress,
  getHabitSlug,
  weekdayLabels,
} from "@/features/habits/data/model";
import { getBusinessDateInZone } from "@/shared/api/client";
import {
  computeDailySeriesForDates,
  DonutRing,
  getCurrentWeekBusinessDates,
} from "@/features/analytics/ui/AnalyticsPage";
import { evaluateAllAchievements } from "@/features/achievements/data/achievements";
import type { IconName } from "@/shared/ui/Icon";
import { triggerHapticFeedback } from "@/app/pwa/deviceApis";
import "./today.css";

// Anillo del resumen móvil. Sin degradado con id: el del DonutRing se duplicaría y fallaría al ocultarse uno de los dos.
function ProgressRing({ pct }: { pct: number }) {
  const radius = 34;
  const length = 2 * Math.PI * radius;
  return (
    <div className="today-ring" role="img" aria-label={`${pct} % del día completado`}>
      <svg viewBox="0 0 80 80" aria-hidden="true">
        <circle cx="40" cy="40" r={radius} />
        <circle
          cx="40"
          cy="40"
          r={radius}
          strokeDasharray={length}
          strokeDashoffset={length * (1 - Math.min(100, Math.max(0, pct)) / 100)}
          transform="rotate(-90 40 40)"
        />
      </svg>
      <span aria-hidden="true">{pct}%</span>
    </div>
  );
}

export function DashboardPage() {
  const { habits: all, state, recordHabitProgress } = useDemo();
  const habits = all.filter((h) => h.status === "active");
  const [quickBanner, setQuickBanner] = useState<string | null>(null);
  // Hábito recién actualizado: anima su tarjeta donde el usuario acaba de pulsar.
  const [justUpdated, setJustUpdated] = useState<{ id: string; done: boolean } | null>(null);
  const feedbackTimer = useRef<number>(0);

  const hasLiveActivity = Boolean(state.session) || state.entries.length > 0;
  const referenceDate = state.session
    ? getBusinessDateInZone(state.profile.timeZone || "America/Mexico_City")
    : state.entries.at(-1)?.date || FIXTURE_DATE;

  const achievementsSummary = useMemo(
    () => evaluateAllAchievements(state, all),
    [state, all],
  );

  const summary = useMemo(() => {
    const { dates, todayIndex } = getCurrentWeekBusinessDates(referenceDate);

    if (!hasLiveActivity) {
      return {
        completionRate: fixtureMetrics.completionRate,
        completed: fixtureMetrics.completed,
        eligible: fixtureMetrics.eligible,
        timeMinutes: fixtureMetrics.timeMinutes,
        period: fixtureMetrics.period,
        series: weeklyValues,
        dates,
        todayIndex,
      };
    }

    const { series } = computeDailySeriesForDates(dates, habits, state.entries);
    const todayDate = dates[todayIndex];

    const completed = habits.filter((h) => {
      const entry = state.entries.find(
        (e) => e.habitId === h.id && e.date === todayDate,
      );
      return h.target > 0 && (entry?.value ?? 0) >= h.target;
    }).length;

    const avgPct = habits.length
      ? Math.round(
          (habits.reduce((acc, h) => {
            const entry = state.entries.find(
              (e) => e.habitId === h.id && e.date === todayDate,
            );
            return acc + clampProgress(entry?.value ?? 0, h.target);
          }, 0) /
            habits.length) *
            10,
        ) / 10
      : 0;

    const timeMinutes = habits
      .filter((h) => h.unit === "min" || h.unit === "minutos")
      .reduce((acc, h) => {
        const entry = state.entries.find(
          (e) => e.habitId === h.id && e.date === todayDate,
        );
        return acc + (entry?.value ?? 0);
      }, 0);

    return {
      completionRate: avgPct,
      completed,
      eligible: habits.length,
      timeMinutes,
      period: `Hoy ${weekdayLabels[todayIndex]} (${todayDate})`,
      series,
      dates,
      todayIndex,
    };
  }, [hasLiveActivity, habits, state.entries, referenceDate]);

  const pending = habits.filter((h) => h.value < h.target).length;
  // Resumen del día calculado con los propios hábitos mostrados (la métrica semanal puede venir de otra fuente).
  const todayPct = habits.length
    ? Math.round(habits.reduce((acc, h) => acc + clampProgress(h.value, h.target), 0) / habits.length)
    : 0;
  const todayMessage = !habits.length
    ? "Crea tu primer hábito para empezar"
    : pending === 0
      ? "¡Todo cumplido hoy!"
      : pending === 1
        ? "Te falta 1 por completar"
        : `Te faltan ${pending} por completar`;
  const metrics: [string, string | number, string, IconName][] = [
    [
      "Hábitos activos",
      habits.length,
      "Rutinas en seguimiento",
      "habitos",
    ],
    ["Cumplimiento", summary.completionRate + " %", summary.period, "analisis"],
    [
      "Tiempo enfocado",
      summary.timeMinutes + " min",
      "Acumulado de hoy",
      "calendario",
    ],
    [
      "Nivel actual",
      `Nivel ${achievementsSummary.level}`,
      `${achievementsSummary.totalPoints} XP acumulados`,
      "confirmado",
    ],
  ];

  async function handleQuickProgress(h: (typeof habits)[number], val: number) {
    await recordHabitProgress(h, val);
    const done = h.target > 0 && val >= h.target;
    triggerHapticFeedback(done ? [14, 40, 22] : [12]);
    setQuickBanner(`✓ ${h.name}: ${val} / ${formatQuantity(h.target, h.unit)}`);
    setJustUpdated({ id: h.id, done });
    window.clearTimeout(feedbackTimer.current);
    feedbackTimer.current = window.setTimeout(() => {
      setQuickBanner(null);
      setJustUpdated(null);
    }, 2400);
  }

  return (
    <div className="dashboard-islands today">
      <nav className="dashboard-tabs" aria-label="Vistas de tu rutina">
        <Link className="selected" to="/hoy" aria-current="page">
          Resumen
        </Link>
        <Link to="/analisis">Gráficas</Link>
        <Link to="/logros">Logros</Link>
        <Link to="/historial">Actividad</Link>
        <span>
          {referenceDate} ·{" "}
          {pending === 0 ? "¡Todo cumplido hoy!" : `${pending} por completar`}
        </span>
      </nav>
      <section
        className="today-summary"
        aria-label="Progreso de hoy"
        data-complete={habits.length > 0 && pending === 0 ? "true" : undefined}
      >
        <ProgressRing pct={todayPct} />
        <div className="today-summary__copy">
          <p className="today-summary__label">HOY</p>
          <strong>
            {habits.length - pending} de {habits.length} {habits.length === 1 ? "hábito" : "hábitos"}
          </strong>
          <span>{todayMessage}</span>
          <div className="progress" aria-hidden="true">
            <span
              className="qc-animated-progress-bar"
              style={{ width: `${achievementsSummary.nextLevelPct}%` }}
            />
          </div>
          <small>
            Nivel {achievementsSummary.level} · {achievementsSummary.totalPoints} XP
          </small>
        </div>
      </section>
      <section
        className="dashboard-kpis"
        aria-label="Resumen de tu progreso"
      >
        {metrics.map(([label, value, note, icon]) => (
          <article className="island-card dashboard-kpi" key={label}>
            <div className="row-between">
              <p>{label}</p>
              <Icon name={icon} />
            </div>
            <strong>{value}</strong>
            <small>{note}</small>
          </article>
        ))}
      </section>
      <div className="dashboard-main">
        <section className="island-card routine-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">REGISTRO RÁPIDO · UN CLIC</p>
              <h2>Tus hábitos de hoy</h2>
            </div>
            <Link className="text-link" to="/habitos">
              Ver todos ↗
            </Link>
          </div>

          {/* Aviso para lectores de pantalla; la confirmación visual ocurre en la tarjeta del hábito. */}
          <p className="today-live" role="status">
            {quickBanner}
          </p>
          {state.syncError && (
            <p className="form-note" role="alert">
              No pudimos actualizar tus hábitos ({state.syncError}). Se muestran los últimos datos guardados.
            </p>
          )}

          <div className="habit-list" aria-busy={state.syncing && !habits.length ? "true" : undefined}>
            {habits.length ? (
              <>
                {habits.map((h) => {
                  const step =
                    h.target >= 1000
                      ? 1000
                      : h.target >= 20
                        ? 5
                        : h.target >= 5
                          ? 1
                          : 1;
                  const isDone = h.target > 0 && h.value >= h.target;
                  const status = isDone ? "done" : h.value > 0 ? "partial" : "pending";
                  const remaining = Math.max(0, h.target - h.value);
                  const slug = getHabitSlug(h);
                  const updated = justUpdated?.id === h.id;
                  return (
                    <div
                      key={h.id}
                      className="qc-habit-card-wrapper"
                      data-status={status}
                      data-pulse={updated ? (justUpdated.done ? "done" : "step") : undefined}
                    >
                      <HabitRow habit={h} />
                      <p className="today-status">
                        {isDone
                          ? "✓ Meta cumplida"
                          : status === "partial"
                            ? `Faltan ${formatQuantity(remaining, h.unit)}`
                            : "Sin avances hoy"}
                      </p>
                      <div className="qc-quick-actions">
                        <button
                          type="button"
                          className="button secondary qc-quick-btn"
                          onClick={() =>
                            void handleQuickProgress(
                              h,
                              Math.min(h.target * 2, h.value + step),
                            )
                          }
                        >
                          +{formatQuantity(step, h.unit)}
                        </button>
                        {!isDone && (
                          <button
                            type="button"
                            className="button primary qc-quick-btn"
                            onClick={() =>
                              void handleQuickProgress(h, h.target)
                            }
                          >
                            ✓ Completar hoy
                          </button>
                        )}
                        <div className="today-secondary">
                          <Link
                            className="button secondary qc-quick-btn"
                            to={`/check-ins/${slug}`}
                          >
                            Evidencia
                          </Link>
                          <Link className="text-link" to={`/detalle/${slug}`}>
                            Gráficas →
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
                <Link className="today-ai" to="/sugerencias">
                  <span className="today-ai__icon" aria-hidden="true">
                    <Icon name="sugerencias" />
                  </span>
                  <span>
                    <strong>Asistente IA</strong>
                    <small>Ideas de rutinas para reforzar tu constancia</small>
                  </span>
                  <span aria-hidden="true">›</span>
                </Link>
              </>
            ) : state.syncing ? (
              <div className="today-skeleton" role="status">
                <span className="today-live">Cargando tus hábitos…</span>
                <i />
                <i />
                <i />
              </div>
            ) : (
              <div className="dashboard-empty">
                <Icon name="habitos" />
                <h3>Tu rutina tiene espacio para algo nuevo</h3>
                <p>Crea tu primer hábito para comenzar a registrar avances.</p>
                <div className="today-empty-actions">
                  <Link className="button primary" to="/nuevo">
                    <Icon name="crear" />
                    Crear hábito
                  </Link>
                  <Link className="button secondary" to="/sugerencias">
                    Pedir ideas al asistente IA
                  </Link>
                </div>
              </div>
            )}
          </div>
          {habits.length > 0 && (
            <Link className="button primary full" to="/nuevo">
              <Icon name="crear" />
              Crear hábito
            </Link>
          )}
          <small className="routine-date">
            Agenda personal · {referenceDate} · {state.profile.timeZone}
          </small>
        </section>
        <aside className="island-card rhythm-panel">
          <div className="row-between">
            <div>
              <p className="eyebrow">PULSO EN TIEMPO REAL</p>
              <h2>Tu ritmo hoy</h2>
            </div>
            <DonutRing
              percentage={summary.completionRate}
              label="HOY"
              sublabel={`${summary.completed}/${summary.eligible} metas`}
            />
          </div>
          <div className="rhythm-week">
            <span>Evolución semanal</span>
            <Chart
              values={summary.series}
              dates={summary.dates}
              todayIndex={summary.todayIndex}
            />
            <small>{summary.period}</small>
          </div>
          <div
            className="privacy-note"
            style={{
              flexDirection: "column",
              alignItems: "stretch",
              gap: "8px",
            }}
          >
            <div className="row-between">
              <strong style={{ fontSize: "0.84rem" }}>
                Progreso hacia Nivel {achievementsSummary.level + 1}
              </strong>
              <span className="qc-xp-pill">
                {achievementsSummary.totalPoints} XP
              </span>
            </div>
            <div className="progress" style={{ margin: 0 }}>
              <span
                className="qc-animated-progress-bar"
                style={{ width: `${achievementsSummary.nextLevelPct}%` }}
              />
            </div>
          </div>
          <Link className="button secondary full" to="/analisis">
            Abrir gráficas semanales y mensuales
          </Link>
        </aside>
      </div>
      <section className="dashboard-bottom" aria-label="Continúa en tu espacio">
        <Link className="island-card dashboard-feature" to="/logros">
          <Icon name="confirmado" />
          <h2>Centro de logros y medallas</h2>
          <p>
            Consulta tus medallas desbloqueadas y las reglas de constancia de
            cada categoría.
          </p>
          <span>Abrir sección de logros ↗</span>
        </Link>
        <Link className="island-card dashboard-feature" to="/historial">
          <Icon name="historial" />
          <h2>Cada avance tiene historia</h2>
          <p>
            Consulta tu línea de tiempo de avances, notas de reflexión y
            galería de evidencias.
          </p>
          <span>Ver historial ↗</span>
        </Link>
        <Link className="island-card dashboard-feature" to="/avisos">
          <Icon name="recordatorio" />
          <h2>Tu próximo momento</h2>
          <p>Revisa tus avisos de rutina y mantén el ritmo de tus hábitos.</p>
          <span>Revisar avisos ↗</span>
        </Link>
      </section>
    </div>
  );
}
