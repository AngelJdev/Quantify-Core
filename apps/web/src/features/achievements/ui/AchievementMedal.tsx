import type { EvaluatedAchievement } from "../data/achievements";

export const TIER_LABELS = {
  bronce: "Bronce",
  plata: "Plata",
  oro: "Oro",
  diamante: "Diamante",
} as const;

/** Medalla + insignia de nivel/XP. Presentacional: se reutiliza en la tarjeta, la hoja de detalle y, más adelante, en tarjetas compartibles. */
export function AchievementMedal({ ach }: { ach: Pick<EvaluatedAchievement, "tier" | "points" | "iconSymbol" | "unlocked"> }) {
  return (
    <div className={`qc-achievement-card tier-${ach.tier} ${ach.unlocked ? "is-unlocked" : "is-locked"} qc-medal-only`}>
      <div className="row-between">
        <span className="qc-achievement-medal" aria-hidden="true">
          {ach.iconSymbol}
        </span>
        <span className={`qc-tier-badge tier-${ach.tier}`}>
          {TIER_LABELS[ach.tier]} · +{ach.points} XP
        </span>
      </div>
    </div>
  );
}
