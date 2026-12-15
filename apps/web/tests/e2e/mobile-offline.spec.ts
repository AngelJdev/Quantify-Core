import { expect, test } from "@playwright/test";

// Fase 4B: indicadores de conexión y registro sin red.
test("aviso de sin conexión, avance local y confirmación al recuperar la red", async ({ page, context }) => {
  await page.addInitScript(() => sessionStorage.setItem("qc_demo_mode", "explicit"));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/hoy");
  const card = page.locator(".qc-habit-card-wrapper").first();
  await card.waitFor();
  await context.setOffline(true);
  await expect(page.locator(".connection-status.is-offline")).toContainText("Sin conexión");
  await card.getByRole("button", { name: /Completar hoy/ }).click();
  await expect(card).toHaveAttribute("data-status", "done");
  await context.setOffline(false);
  await expect(page.locator(".connection-status.is-restored")).toContainText("Conexión restablecida");
  await expect(page.locator(".connection-status")).toBeHidden({ timeout: 6000 });
});
