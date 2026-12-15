import { CARD_TITLES, FORMATS, type ShareCardData, type ShareFormat, type ShareStyle, type Tier } from "./cardModel";

// Dibujo de las tarjetas con Canvas 2D: todo ocurre en el dispositivo y produce un PNG real de 1080 px de ancho.
// El contenido se diseña en un bloque de 760×760 y se escala según el formato; marca y pie son discretos.

export type RenderOptions = { format: ShareFormat; style: ShareStyle; percentOnly?: boolean };

type Palette = { bg0: string; bg1: string; text: string; muted: string; panel: string; line: string; accent: string; accent2: string; good: string; inner: string };
const PALETTES: Record<ShareStyle, Palette> = {
  dark: { bg0: "#0B0F17", bg1: "#16306b", text: "#FFFFFF", muted: "#9DB0CC", panel: "rgba(255,255,255,0.07)", line: "rgba(255,255,255,0.16)", accent: "#4A7DE8", accent2: "#0EA5E9", good: "#10B981", inner: "#101a2e" },
  light: { bg0: "#F4F7FD", bg1: "#c9dcff", text: "#0B0F17", muted: "#44546B", panel: "rgba(11,15,23,0.05)", line: "rgba(11,15,23,0.16)", accent: "#275BC0", accent2: "#0284C7", good: "#059669", inner: "#FFFFFF" },
};
const TIER_COLORS: Record<Tier, [string, string]> = {
  bronce: ["#e0a46a", "#9a5a22"],
  plata: ["#eef2f7", "#8f9bad"],
  oro: ["#ffd75e", "#c98a00"],
  diamante: ["#9be7ff", "#2f7be0"],
};
const FONT = '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const font = (size: number, weight = 700) => `${weight} ${Math.round(size)}px ${FONT}`;

type Ctx = CanvasRenderingContext2D;

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** Ajusta un texto a un ancho y un máximo de líneas: reduce la letra hasta `min` y, si aún no cabe, recorta con "…". */
export function fitLines(ctx: Ctx, text: string, maxW: number, maxLines: number, size: number, min: number, weight = 800) {
  const clean = text.replace(/\s+/g, " ").trim();
  for (let s = size; s >= min; s -= 2) {
    ctx.font = font(s, weight);
    const lines = wrap(ctx, clean, maxW);
    if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= maxW)) return { lines, size: s };
  }
  ctx.font = font(min, weight);
  const lines = wrap(ctx, clean, maxW).slice(0, maxLines);
  const last = lines.length - 1;
  while (last >= 0 && ctx.measureText(lines[last] + "…").width > maxW && lines[last].length > 1) lines[last] = lines[last].slice(0, -1);
  if (last >= 0) lines[last] += "…";
  return { lines, size: min };
}
function wrap(ctx: Ctx, text: string, maxW: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    // Una palabra más ancha que la línea se parte por caracteres (valores extremos o textos sin espacios).
    let w = word;
    while (ctx.measureText(w).width > maxW && w.length > 1) {
      let n = w.length;
      while (n > 1 && ctx.measureText(w.slice(0, n)).width > maxW) n--;
      if (line) { out.push(line); line = ""; }
      out.push(w.slice(0, n));
      w = w.slice(n);
    }
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width <= maxW) line = test;
    else { if (line) out.push(line); line = w; }
  }
  if (line) out.push(line);
  return out;
}
/** Un solo renglón que se encoge hasta caber. */
function fitOne(ctx: Ctx, text: string, maxW: number, size: number, min: number, weight = 800) {
  let s = size;
  ctx.font = font(s, weight);
  while (s > min && ctx.measureText(text).width > maxW) { s -= 2; ctx.font = font(s, weight); }
  return s;
}
function text(ctx: Ctx, t: string, x: number, y: number, size: number, weight: number, color: string, align: CanvasTextAlign = "center", spacing = 0) {
  ctx.font = font(size, weight);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  if ("letterSpacing" in ctx) (ctx as Ctx & { letterSpacing: string }).letterSpacing = `${spacing}px`;
  ctx.fillText(t, x, y);
  if ("letterSpacing" in ctx) (ctx as Ctx & { letterSpacing: string }).letterSpacing = "0px";
}
function pill(ctx: Ctx, label: string, x: number, y: number, p: Palette, size = 30, fill?: string, color?: string) {
  ctx.font = font(size, 700);
  const w = Math.min(680, ctx.measureText(label).width + 56);
  const h = size + 28;
  roundRect(ctx, x - w / 2, y - h / 2, w, h, h / 2);
  ctx.fillStyle = fill ?? p.panel;
  ctx.fill();
  ctx.strokeStyle = p.line;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, label, x, y + 1, size, 700, color ?? p.text);
}

function background(ctx: Ctx, W: number, H: number, p: Palette) {
  const g = ctx.createLinearGradient(0, 0, W * 0.4, H);
  g.addColorStop(0, p.bg0);
  g.addColorStop(1, p.bg1);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (const [cx, cy, r, c] of [[W * 0.9, H * 0.08, W * 0.7, p.accent2], [W * 0.05, H * 0.95, W * 0.8, p.accent]] as const) {
    const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    rg.addColorStop(0, c + "55");
    rg.addColorStop(1, c + "00");
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
  }
}
function brand(ctx: Ctx, W: number, y: number, p: Palette) {
  // Marca propia: anillo con cola (Q) y nombre; discreta, no copia logotipos de terceros.
  const r = 26;
  const x = W / 2 - 92;
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.strokeStyle = p.accent;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + r * 0.35, y + r * 0.35);
  ctx.lineTo(x + r * 1.15, y + r * 1.15);
  ctx.stroke();
  text(ctx, "QUANTIFY", x + 56, y + 2, 40, 800, p.text, "left", 5);
}
function footer(ctx: Ctx, W: number, H: number, p: Palette) {
  text(ctx, "A tu ritmo", W / 2, H - 90, 30, 600, p.muted, "center", 3);
}

function medal(ctx: Ctx, c: Extract<ShareCardData, { kind: "medal" }>, p: Palette) {
  text(ctx, CARD_TITLES.medal.toUpperCase(), 0, -372, 30, 700, p.accent2, "center", 6);
  const [t0, t1] = TIER_COLORS[c.tier];
  const cy = -125;
  ctx.save();
  ctx.shadowColor = t0 + "aa";
  ctx.shadowBlur = 60;
  const g = ctx.createLinearGradient(-180, cy - 180, 180, cy + 180);
  g.addColorStop(0, t0);
  g.addColorStop(1, t1);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, cy, 180, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = p.inner;
  ctx.beginPath();
  ctx.arc(0, cy, 150, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `${150}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = p.text;
  ctx.fillText(c.icon, 0, cy + 8);
  const { lines, size } = fitLines(ctx, c.title, 680, 3, 66, 40);
  const lh = size * 1.12;
  lines.forEach((l, i) => text(ctx, l, 0, 130 + i * lh, size, 800, p.text));
  let y2 = 130 + (lines.length - 1) * lh + 70;
  // Con títulos de tres líneas se omite la categoría para que la tarjeta no invada el pie.
  if (lines.length < 3 && c.category) {
    const cs = fitOne(ctx, c.category.toUpperCase(), 680, 26, 16, 700);
    text(ctx, c.category.toUpperCase(), 0, y2, cs, 700, p.muted, "center", 3);
    y2 += 66;
  }
  pill(ctx, `${c.tier.toUpperCase()} · +${c.points.toLocaleString("es-MX")} XP`, 0, y2, p, 32, t0 + "33", p.text);
}

function streak(ctx: Ctx, c: Extract<ShareCardData, { kind: "streak" }>, p: Palette) {
  text(ctx, "RACHA ACTUAL", 0, -330, 30, 700, p.accent2, "center", 6);
  ctx.font = `150px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("🔥", 0, -210);
  const num = c.current.toLocaleString("es-MX");
  const s = fitOne(ctx, num, 660, 300, 90, 900);
  const g = ctx.createLinearGradient(0, -90, 0, 110);
  g.addColorStop(0, p.text);
  g.addColorStop(1, p.accent2);
  ctx.font = font(s, 900);
  ctx.fillStyle = g;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(num, 0, 10);
  text(ctx, c.current === 1 ? "día seguido" : "días seguidos", 0, 190, 56, 700, p.text);
  const record = c.current > 0 && c.current >= c.longest;
  pill(ctx, record ? "★ Récord personal" : `Mejor racha: ${c.longest.toLocaleString("es-MX")} ${c.longest === 1 ? "día" : "días"}`, 0, 300, p, 34, record ? p.accent + "44" : undefined);
}

function bars(ctx: Ctx, series: number[], labels: string[], p: Palette, top: number, height: number, hi?: number) {
  const n = Math.max(1, series.length);
  const gap = n > 5 ? 26 : 50;
  const bw = Math.min(110, (680 - gap * (n - 1)) / n);
  const total = bw * n + gap * (n - 1);
  series.forEach((v, i) => {
    const pct = Math.max(0, Math.min(100, v));
    const x = -total / 2 + i * (bw + gap);
    roundRect(ctx, x, top, bw, height, 14);
    ctx.fillStyle = p.panel;
    ctx.fill();
    const h = Math.max(pct > 0 ? 12 : 0, (height * pct) / 100);
    if (h > 0) {
      const g = ctx.createLinearGradient(0, top + height - h, 0, top + height);
      g.addColorStop(0, pct >= 100 ? p.good : p.accent2);
      g.addColorStop(1, p.accent);
      roundRect(ctx, x, top + height - h, bw, h, 14);
      ctx.fillStyle = g;
      ctx.fill();
    }
    text(ctx, labels[i] ?? "", x + bw / 2, top + height + 34, 28, i === hi ? 800 : 600, i === hi ? p.text : p.muted);
  });
}

function period(ctx: Ctx, c: Extract<ShareCardData, { kind: "week" | "month" }>, p: Palette, percentOnly: boolean) {
  text(ctx, (c.kind === "week" ? "MI SEMANA" : "MI MES"), 0, -340, 30, 700, p.accent2, "center", 6);
  const lbl = fitOne(ctx, c.periodLabel, 680, 34, 22, 600);
  text(ctx, c.periodLabel, 0, -285, lbl, 600, p.muted);
  const pct = `${c.completionRate}%`;
  const s = fitOne(ctx, pct, 640, 220, 100, 900);
  const g = ctx.createLinearGradient(0, -230, 0, -70);
  g.addColorStop(0, p.text);
  g.addColorStop(1, p.accent2);
  ctx.font = font(s, 900);
  ctx.fillStyle = g;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(pct, 0, -150);
  text(ctx, "de cumplimiento", 0, -40, 40, 600, p.text);
  bars(ctx, c.series, c.labels, p, 20, 230, c.kind === "week" ? c.series.length - 1 : undefined);
  if (!percentOnly) {
    const stat = `${c.completed} de ${c.eligible} metas${c.kind === "week" && c.streak > 0 ? ` · racha ${c.streak}` : ""}`;
    pill(ctx, stat, 0, 345, p, 32);
  }
}

function heatmap(ctx: Ctx, c: Extract<ShareCardData, { kind: "heatmap" }>, p: Palette) {
  text(ctx, "MI CONSTANCIA", 0, -340, 30, 700, p.accent2, "center", 6);
  text(ctx, c.periodLabel, 0, -290, 34, 600, p.muted);
  const cell = 84, gap = 14;
  const w = 7 * cell + 6 * gap;
  c.cells.slice(-28).forEach((d, i) => {
    const x = -w / 2 + (i % 7) * (cell + gap);
    const y = -230 + Math.floor(i / 7) * (cell + gap);
    roundRect(ctx, x, y, cell, cell, 18);
    ctx.fillStyle = d.missed ? p.panel : d.pct >= 100 ? p.good : d.pct >= 50 ? p.accent2 : d.pct > 0 ? p.accent + "99" : p.panel;
    ctx.fill();
    ctx.strokeStyle = p.line;
    ctx.lineWidth = 2;
    ctx.stroke();
  });
  const s = fitOne(ctx, `${c.completionRate}%`, 400, 130, 70, 900);
  text(ctx, `${c.completionRate}%`, 0, 230, s, 900, p.text);
  text(ctx, "de cumplimiento en 28 días", 0, 320, 34, 600, p.muted);
}

function records(ctx: Ctx, c: Extract<ShareCardData, { kind: "records" }>, p: Palette) {
  text(ctx, "RÉCORDS PERSONALES", 0, -340, 30, 700, p.accent2, "center", 6);
  const items = c.items.slice(0, 4);
  const rowH = 150;
  const top = -270 + (4 - items.length) * (rowH / 2);
  items.forEach((it, i) => {
    const y = top + i * (rowH + 14);
    roundRect(ctx, -340, y, 680, rowH, 28);
    ctx.fillStyle = p.panel;
    ctx.fill();
    ctx.strokeStyle = p.line;
    ctx.lineWidth = 2;
    ctx.stroke();
    const ls = fitOne(ctx, it.label, 380, 34, 22, 600);
    text(ctx, it.label, -310, y + rowH / 2, ls, 600, p.muted, "left");
    ctx.font = font(60, 900);
    const vs = fitOne(ctx, it.value, 250, 64, 28, 900);
    text(ctx, it.value, 310, y + rowH / 2, vs, 900, p.text, "right");
  });
}

export function drawCard(ctx: Ctx, card: ShareCardData, opts: RenderOptions) {
  const { width: W, height: H } = FORMATS[opts.format];
  const p = PALETTES[opts.style];
  background(ctx, W, H, p);
  brand(ctx, W, 130, p);
  footer(ctx, W, H, p);
  const k = Math.min(1.45, (H - 340) / 760);
  const cy = (170 + (H - 130)) / 2;
  ctx.save();
  ctx.translate(W / 2, cy);
  ctx.scale(k, k);
  switch (card.kind) {
    case "medal": medal(ctx, card, p); break;
    case "streak": streak(ctx, card, p); break;
    case "week":
    case "month": period(ctx, card, p, Boolean(opts.percentOnly)); break;
    case "heatmap": heatmap(ctx, card, p); break;
    case "records": records(ctx, card, p); break;
  }
  ctx.restore();
}

/** Crea el canvas a tamaño real (1080 px de ancho) y dibuja la tarjeta. */
export async function renderCard(card: ShareCardData, opts: RenderOptions): Promise<HTMLCanvasElement> {
  if (document.fonts?.ready) await document.fonts.ready;
  const { width, height } = FORMATS[opts.format];
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Este navegador no puede generar la imagen.");
  drawCard(ctx, card, opts);
  return canvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo crear el archivo PNG."))), "image/png"),
  );
}
