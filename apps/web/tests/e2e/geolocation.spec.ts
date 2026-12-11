import { expect, test, type Page } from "@playwright/test";

// Geolocation inside the real check-in flow. Coordinates here are synthetic (Playwright overrides),
// so these tests prove the flow, not the device's physical location (see docs/plan-evidencias-rubrica.md).
const fixtureId = "22222222-2222-4222-8222-222222222222";
const checkIn = `/check-ins/${fixtureId}`;
const attach = (page: Page) => page.getByRole("button", { name: /Adjuntar GPS|Actualizar GPS|Localizando/ });
const save = (page: Page) => page.getByRole("button", { name: "Guardar avance y evidencia" });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("qc_demo_mode", "explicit"));
});

test.describe("permiso concedido y coordenadas controladas", () => {
  test.use({ geolocation: { latitude: 10.123456, longitude: -20.654321, accuracy: 15 }, permissions: ["geolocation"] });

  test("adjunta ubicación, la redondea, sobrevive a la recarga y se guarda en la nota", async ({ page, context }) => {
    await page.goto(checkIn);
    await attach(page).click();
    await expect(page.getByText("Ubicación adjunta: 10.12346, -20.65432 (±15 m)")).toBeVisible();

    await page.reload();
    await expect(page.getByText("Ubicación adjunta: 10.12346, -20.65432 (±15 m)")).toBeVisible();

    await context.setOffline(true);
    await save(page).click();
    await expect(page.getByText(/Avance de ejemplo/)).toBeVisible();
    await context.setOffline(false);
    await page.getByRole("link", { name: "Historial" }).first().click();
    await expect(page.getByText(/\[GPS: 10\.12346, -20\.65432 \(±15 m\)\]/).first()).toBeVisible();
  });

  test("quitar la ubicación evita que se guarde", async ({ page }) => {
    await page.goto(checkIn);
    await attach(page).click();
    await page.getByRole("button", { name: "(Quitar)" }).click();
    await expect(page.getByText(/Ubicación adjunta/)).toHaveCount(0);
    await save(page).click();
    await expect(page.getByText(/Avance de ejemplo/)).toBeVisible();
    await page.getByRole("link", { name: "Historial" }).first().click();
    await expect(page.getByText(/\[GPS:/)).toHaveCount(0);
  });
});

test.describe("fallos de geolocalización", () => {
  async function failWith(page: Page, code: number | "unsupported") {
    await page.addInitScript((c) => {
      if (c === "unsupported") {
        Object.defineProperty(Navigator.prototype, "geolocation", { get: () => undefined });
        delete (Navigator.prototype as unknown as Record<string, unknown>).geolocation;
        return;
      }
      const error = { code: c, message: "synthetic", PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 };
      Object.defineProperty(navigator, "geolocation", {
        value: { getCurrentPosition: (_ok: unknown, fail: (e: unknown) => void) => fail(error) },
        configurable: true,
      });
    }, code);
  }

  for (const [name, code, message] of [
    ["permiso denegado", 1, /Permiso de ubicación denegado/],
    ["ubicación no disponible", 2, /no disponible|no pudo/i],
    ["tiempo agotado", 3, /Tiempo de espera agotado/],
    ["navegador sin soporte", "unsupported", /no disponible en este navegador/],
  ] as const) {
    test(`${name}: muestra el motivo, no adjunta coordenadas y permite guardar`, async ({ page }) => {
      await failWith(page, code);
      await page.goto(checkIn);
      await attach(page).click();
      await expect(page.getByText(message)).toBeVisible();
      await expect(page.getByText(/Ubicación adjunta/)).toHaveCount(0);
      await expect(attach(page)).toBeEnabled();
      await save(page).click();
      await expect(page.getByText(/Avance de ejemplo/)).toBeVisible();
      await page.getByRole("link", { name: "Historial" }).first().click();
      await expect(page.getByText(/\[GPS:/)).toHaveCount(0);
    });
  }

  test("sin permiso concedido en Chrome, la solicitud real se rechaza sin bloquear la pantalla", async ({ page }) => {
    await page.goto(checkIn);
    await attach(page).click();
    await expect(page.getByText(/denegado|no disponible|Tiempo de espera/)).toBeVisible({ timeout: 20000 });
    await expect(page.getByText(/Ubicación adjunta/)).toHaveCount(0);
    await expect(save(page)).toBeEnabled();
  });
});
