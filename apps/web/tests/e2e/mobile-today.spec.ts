import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Fase 2, bloque B: pantalla Hoy y registro rápido de hábitos en móvil.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("qc_demo_mode", "explicit"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
});

test("resumen del día, estado por hábito y acceso al asistente IA", async ({ page }) => {
  await page.goto("/hoy");
  await expect(page.getByRole("region", { name: "Progreso de hoy" })).toBeVisible();
  const cards = page.locator(".qc-habit-card-wrapper");
  await expect(cards.first()).toHaveAttribute("data-status", /pending|partial|done/);
  await expect(cards.first().locator(".today-status")).toBeVisible();
  await expect(page.getByRole("link", { name: /Asistente IA/ }).first()).toBeVisible();
});

test("completar un hábito actualiza su estado y funciona sin conexión", async ({ page, context }) => {
  await page.goto("/hoy");
  const card = page.locator(".qc-habit-card-wrapper").first();
  await card.waitFor();
  await context.setOffline(true);
  await card.getByRole("button", { name: /Completar hoy/ }).click();
  await expect(card).toHaveAttribute("data-status", "done");
  await expect(card.getByText("✓ Meta cumplida")).toBeVisible();
  await expect(card.getByRole("button", { name: /Completar hoy/ })).toHaveCount(0);
  await context.setOffline(false);
});

test("sin desbordes, botones ≥44 px y último contenido no queda bajo la barra", async ({ page }) => {
  for (const w of [320, 390, 430]) {
    await page.setViewportSize({ width: w, height: 844 });
    await page.goto("/hoy");
    await page.locator(".qc-habit-card-wrapper").first().waitFor();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  const small = await page.locator(".qc-habit-card-wrapper .qc-quick-btn").evaluateAll((els) =>
    els.filter((e) => e.getBoundingClientRect().height < 44).length);
  expect(small).toBe(0);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const last = await page.locator(".island-content > *:last-child").boundingBox();
  const nav = await page.getByRole("navigation", { name: "Navegación móvil" }).boundingBox();
  expect(last!.y + last!.height).toBeLessThanOrEqual(nav!.y + 1);
});

test("axe sin violaciones en /hoy", async ({ page }) => {
  await page.goto("/hoy");
  await page.locator(".qc-habit-card-wrapper").first().waitFor();
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations).toEqual([]);
});
