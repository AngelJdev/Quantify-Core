import { useState, type KeyboardEvent, type PointerEvent } from "react";
import "./analytics-mobile.css";
import { weeklyValues } from "@/shared/fixtures/demo";
import { weekdayLabels } from "@/features/habits/data/model";

export function Chart({
  expanded = false,
  values = weeklyValues,
  labels = ["L", "M", "X", "J", "V", "S", "D"],
  dates,
  todayIndex,
  detailsByDay,
  missedByDay,
}: {
  expanded?: boolean;
  values?: number[];
  labels?: string[];
  dates?: string[];
  todayIndex?: number;
  detailsByDay?: string[];
  missedByDay?: boolean[];
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  // Selección fijada por toque, arrastre horizontal o teclado; el hover de escritorio no la sustituye.
  const [pinned, setPinned] = useState<number | null>(null);
  const [chartType, setChartType] = useState<"bars" | "area">("bars");
  const safeValues = values.length ? values : weeklyValues;
  const active = hovered ?? pinned ?? todayIndex ?? null;
  const count = safeValues.length;

  // Índice según la posición horizontal del puntero dentro del contenedor (toque, lápiz o ratón).
  const indexAt = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.min(count - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * count)));
  };
  const scrub = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType === "mouse" && e.type === "pointermove" && e.buttons === 0) return;
    setPinned(indexAt(e));
  };
  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setPinned(e.key === "Home" ? 0 : count - 1);
    } else if (step) {
      e.preventDefault();
      setPinned(Math.min(count - 1, Math.max(0, (pinned ?? todayIndex ?? 0) + step)));
    }
  };
  const interactive = expanded
    ? { onPointerDown: scrub, onPointerMove: scrub, onKeyDown: onKey, tabIndex: 0 }
    : {};
  const detail =
    active !== null && active < count
      ? `${weekdayLabels[active] || labels[active]}${dates?.[active] ? ` (${dates[active]})` : ""}: ${Math.round(safeValues[active])}%${detailsByDay?.[active] ? ` · ${detailsByDay[active]}` : ""}`
      : "";

  const ariaSummary = safeValues
    .map(
      (v, i) =>
        `${(weekdayLabels[i] || labels[i] || `Día ${i + 1}`).toLocaleLowerCase("es")} ${v}%`,
    )
    .join(", ");

  // SVG coordinates for smooth animated area/line chart
  const svgWidth = 560;
  const svgHeight = 190;
  const padX = 32;
  const padY = 22;
  const usableW = svgWidth - padX * 2;
  const usableH = svgHeight - padY * 2;

  const points = safeValues.map((val, idx) => {
    const clamped = Math.min(100, Math.max(0, Math.round(val)));
    const x =
      safeValues.length > 1
        ? padX + (idx / (safeValues.length - 1)) * usableW
        : svgWidth / 2;
    const y = padY + usableH - (clamped / 100) * usableH;
    return { x, y, value: clamped };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(" ");
  const areaPath =
    points.length > 1
      ? `M ${points[0].x},${padY + usableH} ` +
        points.map((p) => `L ${p.x},${p.y}`).join(" ") +
        ` L ${points[points.length - 1].x},${padY + usableH} Z`
      : "";

  return (
    <div className="qc-animated-chart-wrapper">
      {expanded && (
        <div
          className="row-between"
          style={{ marginBottom: "0.75rem", flexWrap: "wrap", gap: "0.5rem" }}
        >
          <div className="tabs" role="group" aria-label="Tipo de visualización">
            <button
              type="button"
              className={chartType === "bars" ? "selected" : ""}
              aria-pressed={chartType === "bars"}
              onClick={() => setChartType("bars")}
            >
              Barras animadas
            </button>
            <button
              type="button"
              className={chartType === "area" ? "selected" : ""}
              aria-pressed={chartType === "area"}
              onClick={() => setChartType("area")}
            >
              Curva de tendencia
            </button>
          </div>
          {hovered !== null && (
            <span className="ai-badge qc-chart-hover-badge" role="status">
              {weekdayLabels[hovered] || labels[hovered]}
              {dates?.[hovered] ? ` (${dates[hovered]})` : ""}:{" "}
              <strong>{Math.round(safeValues[hovered])}%</strong>
              {detailsByDay?.[hovered] ? ` · ${detailsByDay[hovered]}` : ""}
            </span>
          )}
        </div>
      )}

      {chartType === "bars" ? (
        <div
          className={`chart qc-chart-enhanced ${expanded ? "expanded" : ""}`}
          role={expanded ? "group" : "img"}
          aria-label={`Gráfica de cumplimiento: ${ariaSummary}${expanded ? ". Usa las flechas para revisar cada día." : ""}`}
          {...interactive}
        >
          <div className="chart-grid" aria-hidden="true">
            <span>100%</span>
            <span>50%</span>
            <span>0%</span>
          </div>
          <div className="bars" aria-hidden="true">
            {safeValues.map((value, i) => {
              const clamped = Math.min(100, Math.max(0, Math.round(value)));
              const isToday = todayIndex === i;
              const isMissed = Boolean(missedByDay?.[i]) && clamped === 0;
              const barTier = isMissed
                ? "tier-missed"
                : clamped >= 100
                  ? "tier-complete"
                  : clamped >= 50
                    ? "tier-mid"
                    : clamped > 0
                      ? "tier-low"
                      : "tier-zero";
              return (
                <div
                  className={`bar-column ${isToday ? "is-today" : ""} ${active === i ? "is-active" : ""}`}
                  key={i}
                  onMouseEnter={() => setHovered(i)}
                  onMouseLeave={() => setHovered(null)}
                >
                  <div className="bar-track">
                    <span
                      className={`qc-bar-fill ${barTier}`}
                      style={{
                        height: `${clamped > 0 ? Math.max(clamped, 6) : isMissed ? 14 : 5}%`,
                        animationDelay: `${i * 55}ms`,
                      }}
                    >
                      <i>{isMissed ? "0% ×" : `${clamped}%`}</i>
                    </span>
                  </div>
                  <small className={isToday ? "today-pill" : ""}>
                    {labels[i] || ["L", "M", "X", "J", "V", "S", "D"][i]}
                    {isToday ? "•" : ""}
                  </small>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div
          className="qc-svg-chart-container"
          role={expanded ? "group" : "img"}
          aria-label={`Gráfica de tendencia: ${ariaSummary}${expanded ? ". Usa las flechas para revisar cada día." : ""}`}
          {...interactive}
        >
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="qc-trend-svg"
          >
            <defs>
              <linearGradient id="qcAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#275BC0" stopOpacity="0.02" />
              </linearGradient>
              <linearGradient id="qcLineGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#275BC0" />
                <stop offset="50%" stopColor="#0EA5E9" />
                <stop offset="100%" stopColor="#10B981" />
              </linearGradient>
            </defs>
            {[0, 50, 100].map((lvl) => {
              const y = padY + usableH - (lvl / 100) * usableH;
              return (
                <g key={lvl}>
                  <line
                    x1={padX}
                    y1={y}
                    x2={svgWidth - padX}
                    y2={y}
                    stroke="rgba(138, 153, 173, 0.22)"
                    strokeDasharray="4 4"
                  />
                  <text
                    x={4}
                    y={y + 4}
                    fill="#8A99AD"
                    fontSize="10"
                    fontWeight="600"
                  >
                    {lvl}%
                  </text>
                </g>
              );
            })}
            {areaPath && (
              <path
                d={areaPath}
                fill="url(#qcAreaGrad)"
                className="qc-animated-area"
              />
            )}
            <polyline
              fill="none"
              stroke="url(#qcLineGrad)"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polylinePoints}
              className="qc-animated-line"
            />
            {points.map((p, idx) => {
              const isToday = todayIndex === idx;
              return (
                <g
                  key={idx}
                  onMouseEnter={() => setHovered(idx)}
                  onMouseLeave={() => setHovered(null)}
                  style={{ cursor: "pointer" }}
                >
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={isToday ? 7 : 5}
                    fill={
                      p.value >= 100
                        ? "#10B981"
                        : isToday
                          ? "#0EA5E9"
                          : "#275BC0"
                    }
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  <text
                    x={p.x}
                    y={p.y - 10}
                    textAnchor="middle"
                    fill="currentColor"
                    fontSize="10"
                    fontWeight="700"
                  >
                    {p.value}%
                  </text>
                  <text
                    x={p.x}
                    y={svgHeight - 4}
                    textAnchor="middle"
                    fill={isToday ? "#0EA5E9" : "#8A99AD"}
                    fontSize="11"
                    fontWeight={isToday ? "800" : "600"}
                  >
                    {labels[idx] || ["L", "M", "X", "J", "V", "S", "D"][idx]}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
      {expanded && (
        <p className="qc-chart-detail" role="status">
          {detail || "Toca una barra para ver el detalle del día."}
        </p>
      )}
    </div>
  );
}
