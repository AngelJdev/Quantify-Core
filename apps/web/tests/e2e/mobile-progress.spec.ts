import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Fase 3, bloque A: Progreso en móvil (gráfica interactiva, KPIs compactos, mapa de calor).
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("qc_demo_mode", "explicit"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
});

test("tocar una barra muestra el detalle del día y las flechas lo recorren", async ({ page }) => {
  await page.goto("/analisis");
  const chart = page.getByRole("group", { name: /Gráfica de cumplimiento/ });
  await expect(chart).toBeVisible();
  const detail = page.locator(".qc-chart-detail").first();
  await expect(detail).toContainText("%"); // el día actual viene preseleccionado
  await chart.scrollIntoViewIfNeeded();
  const box = (await chart.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.07, box.y + box.height / 2); // primera barra (lunes)
  await expect(detail).toContainText(/lunes/i);
  await chart.focus();
  await page.keyboard.press("ArrowRight");
  await expect(detail).toContainText(/martes/i);
  await page.keyboard.press("End");
  await expect(detail).toContainText(/domingo/i);
});

test("selectores de periodo y hábito a ancho completo; cambio a Mes", async ({ page }) => {
  await page.goto("/analisis");
  const select = page.getByLabel("Filtrar gráficas por hábito");
  expect((await select.boundingBox())!.width).toBeGreaterThan(300);
  await page.getByRole("button", { name: "Mes" }).click();
  await expect(page.getByRole("heading", { name: "Evolución mensual por semana" })).toBeVisible();
  await expect(page.locator(".qc-chart-detail").first()).toContainText("%");
});

test("KPIs: cumplimiento a ancho completo y mapa de calor con detalle al tocar", async ({ page }) => {
  await page.goto("/analisis");
  const kpis = page.locator(".analytics-kpis > .card");
  const [a, b] = [(await kpis.nth(0).boundingBox())!, (await kpis.nth(1).boundingBox())!];
  expect(a.width).toBeGreaterThan(b.width * 1.8);
  const cell = page.locator(".qc-heatmap-cell").nth(3);
  await cell.click();
  await expect(cell).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/^\d{4}-\d{2}-\d{2}: /).last()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("curva de tendencia: toque y axe sin violaciones en claro y oscuro", async ({ page }) => {
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await page.goto("/analisis");
    await page.getByRole("button", { name: "Curva de tendencia" }).click();
    const chart = page.getByRole("group", { name: /Gráfica de tendencia/ });
    await chart.scrollIntoViewIfNeeded();
  const box = (await chart.boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.93, box.y + box.height / 2);
    await expect(page.locator(".qc-chart-detail").first()).toContainText(/domingo/i);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
});
