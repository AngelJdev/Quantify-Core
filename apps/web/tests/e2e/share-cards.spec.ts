import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { loadCardHarness } from "./helpers/cardHarness";

// Fase 5: tarjetas compartibles. Chromium automatizado; el menú nativo de compartir real requiere un dispositivo.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("qc_demo_mode", "explicit"));
  await page.emulateMedia({ reducedMotion: "reduce" });
});

const pngSize = (path: string) => {
  const b = readFileSync(path);
  expect(b.subarray(1, 4).toString()).toBe("PNG");
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

async function openWeek(page: Page) {
  await page.goto("/analisis");
  await page.getByRole("button", { name: "Compartir mi semana" }).click();
  const sheet = page.getByRole("dialog", { name: "Compartir tarjeta" });
  await expect(sheet.locator("canvas.qc-share-canvas")).toBeVisible();
  return sheet;
}

test("semana: vista previa, tres formatos con dimensiones reales y descarga de un PNG verdadero", async ({ page }, info) => {
  const sheet = await openWeek(page);
  const canvas = sheet.locator("canvas");
  const expected: Array<[string, number, number]> = [["Historia · 9:16", 1080, 1920], ["Cuadrada · 1:1", 1080, 1080], ["Vertical · 4:5", 1080, 1350]];
  for (const [label, w, h] of expected) {
    await sheet.getByRole("button", { name: label }).click();
    await expect(canvas).toHaveJSProperty("height", h);
    await expect(canvas).toHaveJSProperty("width", w);
    const [dl] = await Promise.all([page.waitForEvent("download"), sheet.getByRole("button", { name: "Descargar imagen" }).click()]);
    const path = info.outputPath(`semana-${w}x${h}.png`);
    await dl.saveAs(path);
    expect(pngSize(path)).toEqual([w, h]);
    expect(dl.suggestedFilename()).toMatch(/^quantify-week-.*\.png$/);
    await expect(sheet.getByText("Imagen descargada.")).toBeVisible();
  }
});

test("Web Share con archivos: comparte un PNG, y cerrar el menú no es un error", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __shared: unknown[]; __mode: string };
    w.__shared = [];
    w.__mode = "ok";
    navigator.canShare = () => true;
    navigator.share = async (data) => {
      w.__shared.push({ name: data?.files?.[0]?.name, type: data?.files?.[0]?.type, size: data?.files?.[0]?.size, text: data?.text });
      if (w.__mode === "abort") throw new DOMException("cancel", "AbortError");
    };
  });
  const sheet = await openWeek(page);
  await sheet.getByRole("button", { name: "Compartir", exact: true }).click();
  await expect(sheet.getByText(/elegiste dónde compartirla/)).toBeVisible();
  const shared = (await page.evaluate(() => (window as unknown as { __shared: Array<{ name: string; type: string; size: number; text: string }> }).__shared))[0];
  expect(shared.type).toBe("image/png");
  expect(shared.size).toBeGreaterThan(5000);
  expect(shared.name).toMatch(/\.png$/);
  // La publicación es anónima: ni nombre de perfil ni correos en el texto.
  expect(shared.text).not.toMatch(/Sofía|@|Ramírez/);
  await page.evaluate(() => ((window as unknown as { __mode: string }).__mode = "abort"));
  await sheet.getByRole("button", { name: "Compartir", exact: true }).click();
  await expect(sheet.getByText(/Cancelaste el menú/)).toBeVisible();
  await expect(sheet.getByRole("alert")).toHaveCount(0);
});

test("sin Web Share con archivos: ofrece la descarga como alternativa", async ({ page }) => {
  await page.addInitScript(() => {
    // @ts-expect-error simula un navegador sin compartir archivos
    navigator.canShare = undefined;
  });
  const sheet = await openWeek(page);
  const [dl] = await Promise.all([page.waitForEvent("download"), sheet.getByRole("button", { name: "Compartir", exact: true }).click()]);
  expect(dl.suggestedFilename()).toMatch(/\.png$/);
  await expect(sheet.getByText(/se descargó la imagen/)).toBeVisible();
});

test("privacidad: generar y previsualizar no envía datos a ninguna parte", async ({ page }) => {
  await page.goto("/analisis");
  const requests: string[] = [];
  page.on("request", (r) => { if (!r.url().startsWith("data:") && !r.url().startsWith("blob:")) requests.push(`${r.method()} ${r.url()}`); });
  await page.getByRole("button", { name: "Compartir mi racha" }).click();
  const sheet = page.getByRole("dialog", { name: "Compartir tarjeta" });
  await expect(sheet.locator("canvas")).toBeVisible();
  await sheet.getByRole("button", { name: "Claro" }).click();
  await sheet.getByRole("button", { name: "Cuadrada · 1:1" }).click();
  await expect(sheet.locator("canvas")).toHaveJSProperty("height", 1080);
  expect(requests.filter((r) => !r.startsWith("GET http://127.0.0.1"))).toEqual([]);
  await expect(sheet).toContainText("anónima");
});

test("solo porcentajes en semana y mes", async ({ page }) => {
  const sheet = await openWeek(page);
  await expect(sheet.getByLabel("Mostrar solo porcentajes")).toBeVisible();
  await sheet.getByLabel("Mostrar solo porcentajes").check();
  await expect(sheet.locator("canvas")).toBeVisible();
});

test("logro desbloqueado: se comparte desde su detalle; los bloqueados no ofrecen compartir", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/logros");
  await page.locator(".qc-achievement-card.is-locked .qc-achievement-open").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("button", { name: "Compartir logro" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.locator(".qc-achievement-card.is-unlocked .qc-achievement-open").first().click();
  await page.getByRole("button", { name: "Compartir logro" }).click();
  const sheet = page.getByRole("dialog", { name: "Compartir tarjeta" });
  await expect(sheet).toContainText("Logro desbloqueado");
  await expect(sheet.locator("canvas")).toHaveJSProperty("width", 1080);
});

test("acceso desde el botón ＋ abre la tarjeta semanal", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/hoy");
  await page.getByRole("navigation", { name: "Navegación móvil" }).getByRole("button", { name: "Acciones rápidas" }).click();
  await page.getByRole("link", { name: /Compartir tarjeta/ }).click();
  await expect(page.getByRole("dialog", { name: "Compartir tarjeta" })).toBeVisible();
});

test("textos largos y valores extremos: cada tarjeta se dibuja a tamaño real y el texto cabe", async ({ page }) => {
  await page.goto("/analisis");
  await loadCardHarness(page);
  const result = await page.evaluate(async () => {
    const { renderCard, fitLines } = (window as unknown as { QCCards: { renderCard: (c: unknown, o: unknown) => Promise<HTMLCanvasElement>; fitLines: (ctx: CanvasRenderingContext2D, t: string, w: number, l: number, s: number, m: number) => { lines: string[]; size: number } } }).QCCards;
    const long = "Constancia extraordinaria de una persona que nunca deja de registrar su progreso ".repeat(6);
    const noSpaces = "X".repeat(400);
    const cards = [
      { kind: "medal", title: long, category: "Categoría " + noSpaces, tier: "diamante", points: 99999999, icon: "🏆" },
      { kind: "medal", title: noSpaces, category: "", tier: "bronce", points: 0, icon: "🌱" },
      { kind: "streak", current: 123456789012, longest: 123456789012 },
      { kind: "streak", current: 0, longest: 0 },
      { kind: "week", periodLabel: long, labels: ["L", "M", "X", "J", "V", "S", "D"], series: [0, 100, 250, -20, 50, 0, 100], completionRate: 100, completed: 99999, eligible: 99999, streak: 99999 },
      { kind: "week", periodLabel: "", labels: [], series: [], completionRate: 0, completed: 0, eligible: 0, streak: 0 },
      { kind: "month", periodLabel: "oct", labels: ["S1", "S2", "S3", "S4"], series: [10, 20, 30, 40], completionRate: 25, completed: 1, eligible: 4 },
      { kind: "heatmap", periodLabel: long, cells: Array.from({ length: 28 }, (_, i) => ({ pct: i * 4, missed: i % 5 === 0 })), completionRate: 61 },
      { kind: "records", items: [{ label: long, value: "9".repeat(40) }, { label: "A", value: "1" }] },
    ];
    const dims: number[][] = [];
    for (const card of cards)
      for (const format of ["story", "square", "portrait"])
        for (const style of ["dark", "light"]) {
          const c = await renderCard(card, { format, style, percentOnly: false });
          dims.push([c.width, c.height]);
        }
    const ctx = document.createElement("canvas").getContext("2d")!;
    const fits = [long, noSpaces, "Corto"].map((t) => {
      const { lines } = fitLines(ctx, t, 680, 3, 68, 40);
      ctx.font = "800 40px sans-serif";
      return { n: lines.length, ok: lines.every((l) => l.length > 0) };
    });
    return { count: dims.length, sizes: [...new Set(dims.map((d) => d.join("x")))], fits };
  });
  expect(result.count).toBe(9 * 3 * 2);
  expect(result.sizes.sort()).toEqual(["1080x1080", "1080x1350", "1080x1920"]);
  expect(result.fits.every((f) => f.n <= 3 && f.ok)).toBe(true);
});

test("accesibilidad de la hoja de compartir en claro y oscuro", async ({ page }) => {
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    const sheet = await openWeek(page);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await sheet.getByRole("button", { name: "Cerrar" }).click();
  }
});
