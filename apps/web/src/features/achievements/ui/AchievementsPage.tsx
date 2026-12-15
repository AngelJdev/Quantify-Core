import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useDemo } from "@/app/DemoProvider";
import { Icon } from "@/shared/ui/Icon";
import { BottomSheet } from "@/shared/ui/BottomSheet";
import { AchievementMedal, TIER_LABELS } from "./AchievementMedal";
import "./achievements-mobile.css";
import { ShareSheet } from "@/features/share/ShareSheet";
import type { ShareCardData } from "@/features/share/cardModel";
import {
  evaluateAllAchievements,
  type AchievementCategory,
  type EvaluatedAchievement,
} from "../data/achievements";

const CATEGORIES: Array<"Todos" | AchievementCategory> = [
  "Todos",
  "Iniciación",
  "Rachas y Constancia",
  "Ejecución Diaria",
  "Especialidades",
  "Evidencia y Reflexión",
  "Maestría",
];

export function AchievementsPage() {
  const { state, habits } = useDemo();
  const [selectedCategory, setSelectedCategory] = useState<
    "Todos" | AchievementCategory
  >("Todos");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "unlocked" | "locked"
  >("all");
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState<EvaluatedAchievement | null>(null);
  const [shareCard, setShareCard] = useState<ShareCardData | null>(null);

  const summary = useMemo(
    () => evaluateAllAchievements(state, habits),
    [state, habits],
  );

  const filtered = useMemo(() => {
    return summary.items.filter((ach) => {
      if (selectedCategory !== "Todos" && ach.category !== selectedCategory)
        return false;
      if (statusFilter === "unlocked" && !ach.unlocked) return false;
      if (statusFilter === "locked" && ach.unlocked) return false;
      if (
        search.trim() &&
        !`${ach.title} ${ach.description} ${ach.category}`
          .toLocaleLowerCase("es")
          .includes(search.toLocaleLowerCase("es"))
      )
        return false;
      return true;
    });
  }, [summary.items, selectedCategory, statusFilter, search]);

  // Los más cercanos a desbloquearse, con datos reales de progreso (ninguno inventado).
  const nextUp = useMemo(
    () =>
      summary.items
        .filter((a) => !a.unlocked && a.progressPct > 0)
        .sort((a, b) => b.progressPct - a.progressPct)
        .slice(0, 3),
    [summary.items],
  );

  const globalPct = Math.round(
    (summary.unlockedCount / summary.totalCount) * 100,
  );

  return (
    <>
      <section className="welcome-card">
        <div>
          <span className="pill light">
            NIVEL {summary.level} · {summary.levelTitle.toUpperCase()}
          </span>
          <h2>
            {summary.unlockedCount} de {summary.totalCount} logros desbloqueados
          </h2>
          <p>
            Cada medalla responde a una regla real de constancia, cumplimiento,
            evidencia o equilibrio en tus hábitos.
          </p>
          <div className="progress" style={{ marginTop: "14px", background: "rgba(255,255,255,0.22)" }}>
            <span
              className="qc-animated-progress-bar"
              style={{
                width: `${globalPct}%`,
                background: "#10B981",
              }}
            />
          </div>
          <p className="caption" style={{ color: "#F4F7FD", marginTop: "8px" }}>
            {summary.totalPoints.toLocaleString("es-MX")} XP acumulados de{" "}
            {summary.maxPoints.toLocaleString("es-MX")} XP totales ({globalPct}
            % completado)
          </p>
        </div>
      </section>

      <section className="stats-grid" aria-label="Resumen de logros">
        <div className="stat card">
          <span className="symbol emerald">
            <Icon name="confirmado" />
          </span>
          <div>
            <p>Medallas obtenidas</p>
            <strong>
              {summary.unlockedCount} / {summary.totalCount}
              <small>logros verificados</small>
            </strong>
          </div>
        </div>
        <div className="stat card">
          <span className="symbol blue">
            <Icon name="analisis" />
          </span>
          <div>
            <p>Puntos de constancia</p>
            <strong>
              {summary.totalPoints.toLocaleString("es-MX")} <em>XP</em>
              <small>Nivel {summary.level} activo</small>
            </strong>
          </div>
        </div>
        <div className="stat card">
          <span className="symbol amber">
            <Icon name="habitos" />
          </span>
          <div>
            <p>Próximo nivel</p>
            <strong>
              {summary.nextLevelPct}%
              <small>{summary.levelTitle}</small>
            </strong>
          </div>
        </div>
      </section>

      {nextUp.length > 0 && (
        <section className="card qc-next-up" aria-label="Próximos logros">
          <h2>Próximos logros</h2>
          <ul>
            {nextUp.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => setDetail(a)}>
                  <span className="qc-next-up__medal" aria-hidden="true">{a.iconSymbol}</span>
                  <span className="qc-next-up__body">
                    <strong>{a.title}</strong>
                    <span className="progress" aria-hidden="true">
                      <span className="qc-animated-progress-bar" style={{ width: `${a.progressPct}%` }} />
                    </span>
                  </span>
                  <span className="qc-next-up__pct">{a.progressPct}%</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <div className="toolbar" style={{ flexWrap: "wrap", gap: "0.75rem" }}>
          <div className="tabs" role="group" aria-label="Estado del logro">
            {(
              [
                ["all", `Todos (${summary.totalCount})`],
                ["unlocked", `Desbloqueados (${summary.unlockedCount})`],
                [
                  "locked",
                  `En progreso (${summary.totalCount - summary.unlockedCount})`,
                ],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={statusFilter === key ? "selected" : ""}
                aria-pressed={statusFilter === key}
                onClick={() => setStatusFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="search">
            <Icon name="buscar" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar logro o categoría..."
              aria-label="Buscar logro"
            />
          </label>
        </div>

        <div
          className="tabs"
          role="group"
          aria-label="Categorías de logros"
          style={{ marginTop: "0.75rem", marginBottom: "1.25rem" }}
        >
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={selectedCategory === cat ? "selected" : ""}
              aria-pressed={selectedCategory === cat}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        {filtered.length ? (
          <div className="qc-achievements-grid">
            {filtered.map((ach, idx) => (
              <article
                key={ach.id}
                className={`qc-achievement-card tier-${ach.tier} ${ach.unlocked ? "is-unlocked" : "is-locked"}`}
                style={{ animationDelay: `${(idx % 12) * 35}ms` }}
              >
                <div className="row-between">
                  <span className="qc-achievement-medal" aria-hidden="true">
                    {ach.iconSymbol}
                  </span>
                  <span className={`qc-tier-badge tier-${ach.tier}`}>
                    {TIER_LABELS[ach.tier]} · +{ach.points} XP
                  </span>
                </div>
                {/* Solo móvil: la tarjeta se compacta y este botón abre el detalle completo. */}
                <button type="button" className="qc-achievement-open" onClick={() => setDetail(ach)}>
                  Ver detalle de {ach.title}, {ach.unlocked ? "desbloqueado" : `${ach.progressPct}% de progreso`}
                </button>
                <div>
                  <span className="eyebrow">{ach.category.toUpperCase()}</span>
                  <h3>{ach.title}</h3>
                  <p>{ach.description}</p>
                </div>
                <div>
                  <div className="row-between caption">
                    <span>
                      {ach.unlocked ? "¡Desbloqueado!" : "Progreso actual"}
                    </span>
                    <strong>
                      {Math.min(ach.current, ach.target).toLocaleString("es-MX")}{" "}
                      / {ach.target.toLocaleString("es-MX")} ({ach.progressPct}
                      %)
                    </strong>
                  </div>
                  <div className="progress" style={{ marginTop: "6px" }}>
                    <span
                      className="qc-animated-progress-bar"
                      style={{
                        width: `${ach.progressPct}%`,
                        background: ach.unlocked
                          ? "#10B981"
                          : "var(--qc-action)",
                      }}
                    />
                  </div>
                  <p className="caption" style={{ marginTop: "6px", fontSize: "0.75rem" }}>
                    Regla: {ach.ruleExplanation}
                  </p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty">
            <h3>No encontramos logros con ese filtro</h3>
            <p>Prueba otra categoría o registra un avance en tus hábitos.</p>
            <div className="form-actions">
              <button
                type="button"
                className="button secondary"
                onClick={() => {
                  setSelectedCategory("Todos");
                  setStatusFilter("all");
                  setSearch("");
                }}
              >
                Ver todos los logros
              </button>
              <Link className="button primary" to="/check-ins">
                Registrar avance
              </Link>
            </div>
          </div>
        )}
      </section>

      <BottomSheet
        open={detail !== null}
        onClose={() => setDetail(null)}
        title={detail?.title ?? "Logro"}
        description={detail?.category}
      >
        {detail && (
          <div className="qc-achievement-detail">
            <AchievementMedal ach={detail} />
            <p>{detail.description}</p>
            <div className="row-between caption">
              <span>{detail.unlocked ? "¡Desbloqueado!" : "Progreso actual"}</span>
              <strong>
                {Math.min(detail.current, detail.target).toLocaleString("es-MX")} /{" "}
                {detail.target.toLocaleString("es-MX")} ({detail.progressPct}%)
              </strong>
            </div>
            <div className="progress">
              <span
                className="qc-animated-progress-bar"
                style={{ width: `${detail.progressPct}%`, background: detail.unlocked ? "#10B981" : "var(--qc-action)" }}
              />
            </div>
            <p className="caption">Regla: {detail.ruleExplanation}</p>
            {detail.unlocked && (
              <button
                type="button"
                className="button primary"
                onClick={() => {
                  setShareCard({
                    kind: "medal",
                    title: detail.title,
                    category: detail.category,
                    tier: detail.tier,
                    points: detail.points,
                    icon: detail.iconSymbol,
                  });
                  setDetail(null);
                }}
              >
                Compartir logro
              </button>
            )}
          </div>
        )}
      </BottomSheet>
      <ShareSheet card={shareCard} open={shareCard !== null} onClose={() => setShareCard(null)} />
    </>
  );
}
