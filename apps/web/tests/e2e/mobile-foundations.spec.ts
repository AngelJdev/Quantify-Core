import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Fase 1 de la optimización móvil. Emulación de viewport y puntero táctil: no sustituye a Safari de iOS
// ni a Chrome de Android en dispositivo real (teclado virtual, áreas seguras y modo instalado).
const fixtureId = "22222222-2222-4222-8222-222222222222";
const routes = ["/hoy", "/habitos", "/nuevo", `/detalle/${fixtureId}`, `/check-ins/${fixtureId}`, "/historial", "/analisis", "/logros", "/sugerencias", "/avisos", "/amigos", "/ajustes", "/ajustes?seccion=Privacidad"];

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("qc_demo_mode", "explicit"));
  await page.emulateMedia({ reducedMotion: "reduce" });
});

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const width of [320, 360, 390, 430]) {
  test(`sin desbordamiento horizontal a ${width}px en las rutas de la app`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const route of routes) {
      await page.goto(route);
      await expect(page.locator("h1")).toHaveCount(1);
      expect(await overflow(page), `${route} a ${width}px`).toBeLessThanOrEqual(0);
    }
  });
}

test("la cabecera compacta deja el contenido arriba y conserva el h1 para lectores de pantalla", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/hoy");
  const header = (await page.locator(".app-header").boundingBox())!;
  expect(header.height).toBeLessThanOrEqual(60);
  await expect(page.locator(".app-header-title")).toHaveText("Hoy");
  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toHaveText("Tu rutina, a tu ritmo");
  expect((await h1.boundingBox())!.height).toBeLessThanOrEqual(1);
  const sceneTop = (await page.locator(".island-scene").boundingBox())!.y;
  // Fase 0: el encabezado terminaba en 302 px (36 % de 844 px). Objetivo: 15-22 % con el banner de demostración.
  expect(sceneTop / 844).toBeLessThan(0.22);
  await expect(page.getByLabel("Modo demostración")).toContainText("cambios temporales en esta pestaña");
  await expect(page.getByRole("link", { name: "Acceder a mi cuenta" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Crear hábito" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver avisos" })).toBeVisible();
});

test("escritorio conserva la cabecera completa y el encabezado de página", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/hoy");
  await expect(page.locator(".app-header-title")).toBeHidden();
  await expect(page.locator(".page-heading").getByRole("link", { name: "Crear hábito" })).toBeVisible();
  await expect(page.locator(".app-header-create")).toBeHidden();
  await expect(page.locator(".page-heading p")).toBeVisible();
  await expect(page.getByRole("button", { name: "Personalizar apariencia" })).toBeVisible();
});

test("campos de formulario de 16 px y controles táctiles de 44 px en móvil", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await context.addInitScript(() => sessionStorage.setItem("qc_demo_mode", "explicit"));
  const page = await context.newPage();
  for (const route of ["/nuevo", `/check-ins/${fixtureId}`, "/ajustes"]) {
    await page.goto(route);
    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("input:not([type=checkbox],[type=radio],[type=range],[type=file],[type=hidden]), select, textarea")]
        .filter((e) => e.getBoundingClientRect().width > 0 && parseFloat(getComputedStyle(e).fontSize) < 16)
        .map((e) => `${e.tagName}.${e.className}`),
    );
    expect(small, `${route}: campos con menos de 16 px`).toEqual([]);
  }
  await page.goto("/hoy");
  const targets = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>(".app-header a, .app-header button, .island-mobile-nav a, .demo-banner a, .tabs a, .tabs button, .qc-quick-btn")]
      .filter((e) => e.getBoundingClientRect().width > 0)
      .map((e) => ({ name: (e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 24), h: Math.round(e.getBoundingClientRect().height), w: Math.round(e.getBoundingClientRect().width) }))
      .filter((t) => t.h < 44 || t.w < 44),
  );
  expect(targets, "controles principales menores de 44 px").toEqual([]);
  await context.close();
});

test.describe("BottomSheet (menú móvil)", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 600 });
    await page.goto("/hoy");
  });
  const trigger = (page: Page) => page.getByRole("button", { name: "Abrir menú", exact: true });
  const sheet = (page: Page) => page.getByRole("dialog", { name: "Tu espacio" });

  test("abre, enfoca el título, fija la página y restaura el foco con Escape", async ({ page }) => {
    await trigger(page).click();
    await expect(sheet(page)).toBeVisible();
    await expect(sheet(page).getByRole("heading", { name: "Tu espacio" })).toBeFocused();
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe("hidden");
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(sheet(page)).toHaveCount(0);
    await expect(trigger(page)).toBeFocused();
  });

  test("cierra con el botón y al pulsar fuera, pero no al pulsar dentro", async ({ page }) => {
    await trigger(page).click();
    await sheet(page).getByText("Instalar app").hover();
    await sheet(page).getByRole("heading", { name: "Tu espacio" }).click();
    await expect(sheet(page)).toBeVisible();
    await page.mouse.click(195, 5); // por encima del panel, que deja 16 px libres arriba
    await expect(sheet(page)).toHaveCount(0);
    await trigger(page).click();
    await page.getByRole("button", { name: "Cerrar menú" }).click();
    await expect(sheet(page)).toHaveCount(0);
  });

  test("su contenido se desplaza dentro de la hoja sin mover la página", async ({ page }) => {
    await trigger(page).click();
    const body = page.locator(".qc-sheet__body");
    expect(await body.evaluate((e) => e.scrollHeight > e.clientHeight)).toBe(true);
    await body.evaluate((e) => e.scrollTo(0, e.scrollHeight));
    expect(await body.evaluate((e) => e.scrollTop)).toBeGreaterThan(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    const box = (await page.locator(".qc-sheet__panel").boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(600);
  });

  test("se cierra arrastrando la cabecera hacia abajo", async ({ page }) => {
    await trigger(page).click();
    await expect(page.locator('.qc-sheet[data-state="open"]')).toBeVisible(); // terminada la entrada, el asa ya está en su sitio
    const grabber = (await page.locator(".qc-sheet__grabber").boundingBox())!;
    await page.mouse.move(grabber.x + 20, grabber.y + 2);
    await page.mouse.down();
    await page.mouse.move(grabber.x + 20, grabber.y + 80, { steps: 5 });
    await page.mouse.move(grabber.x + 20, grabber.y + 220, { steps: 5 });
    await page.mouse.up();
    await expect(sheet(page)).toHaveCount(0);
  });

  test("navega desde el menú y se cierra", async ({ page }) => {
    await trigger(page).click();
    await sheet(page).getByRole("link", { name: "Logros" }).click();
    await expect(page).toHaveURL(/\/logros$/);
    await expect(sheet(page)).toHaveCount(0);
  });

  test("ofrece tema y apariencia en el menú", async ({ page }) => {
    await trigger(page).click();
    await sheet(page).getByRole("button", { name: /Cambiar a tema/ }).click();
    await expect(page.locator("html")).toHaveAttribute("data-qc-theme", /dark|light/);
    await sheet(page).getByRole("button", { name: "Personalizar apariencia" }).click();
    await expect(page.getByRole("dialog", { name: "Tu forma de verlo" })).toBeVisible();
  });
});
