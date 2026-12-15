// Modelo de las tarjetas compartibles. Solo contiene lo que se dibuja: nunca nombre, correo, identificadores ni fotos.
export type ShareFormat = "story" | "square" | "portrait";
export type ShareStyle = "dark" | "light";
export type Tier = "bronce" | "plata" | "oro" | "diamante";

export const FORMATS: Record<ShareFormat, { label: string; ratio: string; width: number; height: number }> = {
  story: { label: "Historia", ratio: "9:16", width: 1080, height: 1920 },
  square: { label: "Cuadrada", ratio: "1:1", width: 1080, height: 1080 },
  portrait: { label: "Vertical", ratio: "4:5", width: 1080, height: 1350 },
};

export type MedalCard = {
  kind: "medal";
  title: string;
  category: string;
  tier: Tier;
  points: number;
  icon: string;
};
export type StreakCard = { kind: "streak"; current: number; longest: number };
export type WeekCard = {
  kind: "week";
  periodLabel: string;
  labels: string[];
  series: number[]; // porcentaje por día, 0–100
  completionRate: number;
  completed: number;
  eligible: number;
  streak: number;
};
export type MonthCard = {
  kind: "month";
  periodLabel: string;
  labels: string[];
  series: number[]; // porcentaje por semana
  completionRate: number;
  completed: number;
  eligible: number;
};
export type HeatmapCard = {
  kind: "heatmap";
  periodLabel: string;
  cells: Array<{ pct: number; missed: boolean }>; // 28 días, de más antiguo a más reciente
  completionRate: number;
};
export type RecordsCard = {
  kind: "records";
  items: Array<{ label: string; value: string }>; // máx. 4
};
export type ShareCardData = MedalCard | StreakCard | WeekCard | MonthCard | HeatmapCard | RecordsCard;

export const CARD_TITLES: Record<ShareCardData["kind"], string> = {
  medal: "Logro desbloqueado",
  streak: "Racha",
  week: "Resumen semanal",
  month: "Resumen mensual",
  heatmap: "Consistencia",
  records: "Récords personales",
};

/** Texto para compartir junto a la imagen (o copiar). Sin datos personales. */
export function shareText(card: ShareCardData): string {
  switch (card.kind) {
    case "medal":
      return `Desbloqueé «${card.title}» (${card.tier}) en Quantify. #Quantify`;
    case "streak":
      return `Llevo ${card.current} ${card.current === 1 ? "día" : "días"} de racha en Quantify${card.longest > card.current ? ` (mi mejor: ${card.longest})` : ""}. #Quantify`;
    case "week":
      return `Mi semana en Quantify: ${card.completionRate}% de cumplimiento. #Quantify`;
    case "month":
      return `Mi mes en Quantify: ${card.completionRate}% de cumplimiento. #Quantify`;
    case "heatmap":
      return `Mi consistencia de los últimos 28 días en Quantify: ${card.completionRate}%. #Quantify`;
    case "records":
      return `Mis récords personales en Quantify. #Quantify`;
  }
}

export function fileName(card: ShareCardData, format: ShareFormat): string {
  return `quantify-${card.kind}-${FORMATS[format].ratio.replace(":", "x")}.png`;
}
