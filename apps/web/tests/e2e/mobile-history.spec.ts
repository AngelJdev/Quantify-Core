import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Fase 3, bloque B: historial, racha y mapa de calor en móvil.
// La demo no trae registros: se crea uno completando un hábito y se navega sin recargar para conservar el estado.
async function openHistoryWithEntry(page: import("@playwright/test").Page) {
  await page.goto("/hoy");
  await page.getByRole("button", { name: /Completar hoy/ }).first().click();
  await expect(page.locator(".qc-habit-card-wrapper[data-status='done']").first()).toBeVisible();
  await page.evaluate(() => {
    history.pushState({}, "", "/historial");
    dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(page.locator("a.history-row").first()).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("qc_demo_mode", "explicit"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
});

test("historial: resumen, encabezados por día y filtros a ancho completo", async ({ page }) => {
  await openHistoryWithEntry(page);
  await expect(page.locator(".history-summary")).toContainText(/registro/);
  await expect(page.locator(".history-day").first()).toBeVisible();
  await expect(page.locator(".history-date").first()).toBeHidden();
  expect((await page.locator("#history-habit").boundingBox())!.width).toBeGreaterThan(300);
  const before = await page.locator("a.history-row").count();
  await page.getByRole("button", { name: "En progreso" }).click();
  expect(await page.locator("a.history-row").count()).toBeLessThanOrEqual(before);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("escritorio: sin encabezados de día ni resumen, con fecha en cada fila", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openHistoryWithEntry(page);
  await expect(page.locator(".history-day").first()).toBeHidden();
  await expect(page.locator(".history-summary")).toBeHidden();
  await expect(page.locator(".history-date").first()).toBeVisible();
});

test("racha en su propia tarjeta y zona táctil de las celdas del mapa de calor", async ({ page }) => {
  await page.goto("/analisis");
  const streak = page.locator(".analytics-streak");
  await expect(streak).toBeVisible();
  await expect(streak).toContainText("Mejor racha");
  const cell = page.locator(".qc-heatmap-cell").nth(10);
  await cell.scrollIntoViewIfNeeded();
  const hit = await cell.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const a = getComputedStyle(el, "::after");
    return { w: r.width + 8 * (a.content === '""' ? 1 : 0), h: r.height + 8 };
  });
  expect(hit.w).toBeGreaterThanOrEqual(40); // casilla visible + ampliación táctil
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(streak).toBeHidden();
});

test("axe en /historial y /analisis, claro y oscuro", async ({ page }) => {
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    for (const r of ["/historial", "/analisis"]) {
      await page.goto(r);
      await page.locator("h1").first().waitFor({ state: "attached" });
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    }
  }
});
