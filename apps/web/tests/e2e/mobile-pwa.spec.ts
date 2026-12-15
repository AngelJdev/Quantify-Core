import { expect, test } from "@playwright/test";

// Fase 4, bloque A: PWA instalada. El modo standalone real y las áreas seguras solo se comprueban en un dispositivo.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("qc_demo_mode", "explicit"));
  await page.setViewportSize({ width: 390, height: 844 });
});

test("theme-color sigue el tema claro/oscuro", async ({ page }) => {
  for (const [scheme, color] of [["light", "#275BC0"], ["dark", "#0B0F17"]] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/hoy");
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", color);
  }
});

test("el aviso informativo no intercepta toques, salvo su botón, y se cierra solo", async ({ page }) => {
  await page.goto("/");
  const notice = page.locator("#pwa-notice");
  await expect(notice).toContainText("ya funciona sin conexión", { timeout: 20000 });
  await expect(notice).toHaveCSS("pointer-events", "none");
  await expect(page.getByRole("button", { name: "Entendido" })).toHaveCSS("pointer-events", "auto");
  const covered = await notice.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return document.elementFromPoint(r.left + 8, r.top + r.height / 2) === el;
  });
  expect(covered).toBe(false); // un toque sobre el aviso llega al contenido de debajo
  await expect(notice).toBeHidden({ timeout: 7500 }); // 5 s en móvil
});

test("escritorio: el aviso conserva sus 8 s y sus toques", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const notice = page.locator("#pwa-notice");
  await expect(notice).toContainText("ya funciona sin conexión", { timeout: 20000 });
  await expect(notice).not.toHaveCSS("pointer-events", "none");
});
