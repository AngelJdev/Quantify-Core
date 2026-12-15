import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Fase 3, bloque C: logros y medallas en móvil.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("qc_demo_mode", "explicit"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
});

test("rejilla de 3 columnas, bloqueado vs desbloqueado y detalle en BottomSheet", async ({ page }) => {
  await page.goto("/logros");
  const cards = page.locator(".qc-achievements-grid > .qc-achievement-card");
  await expect(cards.first()).toBeVisible();
  const [a, b, c] = await Promise.all([0, 1, 2].map(async (i) => (await cards.nth(i).boundingBox())!));
  expect(Math.abs(a.y - b.y) + Math.abs(b.y - c.y)).toBeLessThan(2); // misma fila
  await expect(page.locator(".qc-achievement-card.is-unlocked").first()).toBeVisible();
  await expect(page.locator(".qc-achievement-card.is-locked").first()).toBeVisible();
  const open = page.locator(".qc-achievement-open").first();
  const label = await open.textContent();
  await open.click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText("Regla:");
  await expect(sheet).toContainText(/Progreso actual|Desbloqueado/);
  expect(label).toMatch(/Ver detalle de/);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("próximos logros con progreso real abre el detalle", async ({ page }) => {
  await page.goto("/logros");
  const next = page.getByRole("region", { name: "Próximos logros" });
  if (await next.count()) {
    await next.getByRole("button").first().click();
    await expect(page.getByRole("dialog")).toContainText("Progreso actual");
  }
});

test("filtro sin resultados muestra el estado vacío", async ({ page }) => {
  await page.goto("/logros");
  await page.getByLabel("Buscar logro").fill("zzzzzz-no-existe");
  await expect(page.getByText("No encontramos logros con ese filtro")).toBeVisible();
});

test("escritorio: tarjeta completa, sin botón de detalle ni próximos logros", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/logros");
  await expect(page.locator(".qc-achievement-open").first()).toBeHidden();
  await expect(page.locator(".qc-next-up")).toBeHidden();
  await expect(page.locator(".qc-achievement-card p").first()).toBeVisible();
});

test("axe claro y oscuro", async ({ page }) => {
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await page.goto("/logros");
    await page.locator(".qc-achievement-card").first().waitFor();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
});
