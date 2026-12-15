import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Fase 2, bloque A: barra inferior Hoy · Progreso · ＋ · Social · Perfil y hoja de acciones rápidas.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("qc_demo_mode", "explicit"));
  await page.emulateMedia({ reducedMotion: "reduce" });
});

const nav = (page: Page) => page.getByRole("navigation", { name: "Navegación móvil" });
const add = (page: Page) => nav(page).getByRole("button", { name: "Acciones rápidas" });
const sheet = (page: Page) => page.getByRole("dialog", { name: "Acciones rápidas" });

test.describe("móvil 390 px", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
  });

  test("cuatro destinos con el ＋ en el centro, Social apunta a /amigos", async ({ page }) => {
    await page.goto("/hoy");
    await expect(nav(page).getByRole("link")).toHaveText(["Hoy", "Progreso", "Social", "Perfil"]);
    await expect(nav(page).getByRole("link", { name: "Social" })).toHaveAttribute("href", "/amigos");
    const order = await nav(page).locator("> *").evaluateAll((els) => els.map((e) => e.tagName + (e.getAttribute("aria-label") ?? e.textContent)));
    expect(order[2]).toBe("BUTTONAcciones rápidas");
    const box = (await add(page).boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(Math.abs(box.x + box.width / 2 - 195)).toBeLessThanOrEqual(2); // centrado
    const navBox = (await nav(page).boundingBox())!;
    expect([navBox.x, navBox.width, navBox.height]).toEqual([24, 342, 72]); // la isla conserva su geometría
    await expect(page.locator(".app-header").getByRole("link", { name: "Crear hábito" })).toHaveCount(0);
  });

  test("marca el destino activo, incluidas rutas anidadas, y ninguno en IA hábitos", async ({ page }) => {
    for (const [route, name] of [["/hoy", "Hoy"], ["/habitos", "Hoy"], ["/logros", "Progreso"], ["/amigos", "Social"], ["/avisos", "Perfil"]]) {
      await page.goto(route);
      await expect(nav(page).locator('[aria-current="page"]')).toHaveText(new RegExp(`^${name}`));
    }
    await page.goto("/sugerencias");
    await expect(nav(page).locator('[aria-current="page"]')).toHaveCount(0);
    await expect(nav(page)).not.toHaveAttribute("data-fluid-nav", "ready");
  });

  test("el ＋ abre la hoja con tres acciones y sin Compartir tarjeta", async ({ page }) => {
    await page.goto("/hoy");
    await add(page).click();
    await expect(sheet(page)).toBeVisible();
    await expect(sheet(page).getByRole("link")).toHaveText([/Registrar avance/, /Nuevo hábito/, /Asistente IA/]);
    await expect(sheet(page).getByText(/compartir/i)).toHaveCount(0);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(sheet(page)).toHaveCount(0);
    await expect(add(page)).toBeFocused();
  });

  for (const [action, url] of [["Registrar avance", /\/check-ins$/], ["Nuevo hábito", /\/nuevo$/], ["Asistente IA", /\/sugerencias$/]] as const) {
    test(`acción «${action}» navega y cierra la hoja`, async ({ page }) => {
      await page.goto("/hoy");
      await add(page).click();
      await sheet(page).getByRole("link", { name: new RegExp(action) }).click();
      await expect(page).toHaveURL(url);
      await expect(sheet(page)).toHaveCount(0);
    });
  }

  for (const scheme of ["light", "dark"] as const) {
    test(`sin desbordamiento ni violaciones axe en ${scheme} a 320 px`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await page.setViewportSize({ width: 320, height: 640 });
      await page.goto("/amigos");
      await expect(page.locator("h1")).toHaveCount(1); // la ruta carga en diferido
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    });
  }
});

test("escritorio: sin barra inferior ni ＋; la lateral dice Social y apunta a /amigos", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/hoy");
  await expect(nav(page)).toBeHidden();
  await expect(add(page)).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Accesos rápidos" }).getByRole("link", { name: "Social" })).toHaveAttribute("href", "/amigos");
  await expect(page.locator(".page-heading").getByRole("link", { name: "Crear hábito" })).toBeVisible();
});
