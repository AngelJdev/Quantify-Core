import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Fase 2, bloque C: listado, creación y edición de hábitos en móvil.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("qc_demo_mode", "explicit"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
});

test("pluraliza la cantidad: +1 vaso, +5 min", async ({ page }) => {
  await page.goto("/habitos");
  await expect(page.getByRole("button", { name: /^\+1 vaso$/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /\+1 vasos/ })).toHaveCount(0);
});

test("formulario: objetivos táctiles, sin desbordes y acciones sobre la barra inferior", async ({ page }) => {
  for (const w of [320, 390, 430]) {
    await page.setViewportSize({ width: w, height: 844 });
    await page.goto("/nuevo");
    await page.getByLabel("Nombre del hábito").waitFor();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  const small = await page
    .locator(".qc-habit-editor-form :is(button, .qc-day-tile, select, input:not([type=checkbox]))")
    .evaluateAll((els) => els.filter((e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.height < 43.5; }).map((e) => e.outerHTML.slice(0, 70) + Math.round(e.getBoundingClientRect().height)));
  expect(small).toEqual([]);
  const save = page.getByRole("button", { name: "Previsualizar hábito" });
  const nav = (await page.getByRole("navigation", { name: "Navegación móvil" }).boundingBox())!;
  const box = (await save.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(nav.y + 1);
});

test("con el campo enfocado la barra inferior se oculta", async ({ page }) => {
  await page.goto("/nuevo");
  await page.getByLabel("Nombre del hábito").focus();
  await expect(page.getByRole("navigation", { name: "Navegación móvil" })).toBeHidden();
});

test("cancelar con cambios pide confirmar; sin cambios sale directo", async ({ page }) => {
  await page.goto("/nuevo");
  await page.getByRole("link", { name: "Cancelar" }).click();
  await expect(page).toHaveURL(/\/habitos$/);
  await page.goto("/nuevo");
  await page.getByLabel("Nombre del hábito").fill("Estirar");
  await page.getByRole("button", { name: "Cancelar" }).click();
  const sheet = page.getByRole("dialog", { name: "¿Descartar los cambios?" });
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: "Seguir editando" }).click();
  await expect(page).toHaveURL(/\/nuevo$/);
  await expect(page.getByLabel("Nombre del hábito")).toHaveValue("Estirar");
  await page.getByRole("button", { name: "Cancelar" }).click();
  await page.getByRole("dialog", { name: "¿Descartar los cambios?" }).getByRole("button", { name: "Descartar" }).click();
  await expect(page).toHaveURL(/\/habitos$/);
});

test("validación visible, previsualizar en hoja y guardar", async ({ page }) => {
  await page.goto("/nuevo");
  await page.getByRole("button", { name: "Previsualizar hábito" }).click();
  await expect(page.getByRole("alert").first()).toContainText("Revisa los campos");
  await page.getByLabel("Nombre del hábito").fill("Estirar");
  await page.getByLabel("Meta diaria").fill("1");
  await page.getByLabel("Unidad").selectOption("vasos");
  await page.getByRole("button", { name: "Previsualizar hábito" }).click();
  const sheet = page.getByRole("dialog", { name: "Así se verá tu hábito" });
  await expect(sheet).toContainText("1 vaso");
  await sheet.getByRole("button", { name: "Ver en mi rutina" }).click();
  await expect(page).toHaveURL(/\/detalle\//);
});

test("axe en /habitos y /nuevo", async ({ page }) => {
  for (const r of ["/habitos", "/nuevo"]) {
    await page.goto(r);
    await page.locator("h1").waitFor();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
});

test("navegar dentro de la app con cambios conserva el borrador al volver", async ({ page }) => {
  await page.goto("/nuevo");
  await page.getByLabel("Nombre del hábito").fill("Borrador a salvo");
  await page.getByLabel("Nombre del hábito").blur(); // con el campo enfocado la barra inferior está oculta
  await page.getByRole("navigation", { name: "Navegación móvil" }).getByRole("link", { name: "Progreso" }).click();
  await expect(page).toHaveURL(/\/analisis/);
  await page.goto("/nuevo");
  await expect(page.getByLabel("Nombre del hábito")).toHaveValue("Borrador a salvo");
});

test("estado vacío del listado ofrece volver a activos y crear", async ({ page }) => {
  await page.goto("/habitos");
  await page.getByRole("button", { name: "Archivados" }).click();
  await expect(page.getByText("Todavía no hay hábitos en este estado")).toBeVisible();
  await expect(page.getByRole("link", { name: "Crear hábito" })).toBeVisible();
});

test("escritorio: la previsualización usa BottomSheet y el pie no es fijo", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/nuevo");
  await page.getByLabel("Nombre del hábito").fill("Escritorio");
  await page.getByRole("button", { name: "Previsualizar hábito" }).click();
  await expect(page.getByRole("dialog", { name: "Así se verá tu hábito" })).toBeVisible();
  await page.getByRole("button", { name: "Seguir editando" }).click();
  await expect(page.locator(".qc-editor-footer")).toHaveCSS("position", "static");
});
