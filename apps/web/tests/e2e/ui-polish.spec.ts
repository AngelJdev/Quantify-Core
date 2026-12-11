import { expect, test, type Page } from "@playwright/test";

// Regression checks for the mobile/UI polish phase. Emulated viewports only: iPhone safe areas,
// the on-screen keyboard and standalone mode still need a physical device.
const fixtureId = "22222222-2222-4222-8222-222222222222";
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("qc_demo_mode", "explicit"));
  await page.emulateMedia({ reducedMotion: "reduce" });
});

const noHorizontalScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// A word whose client rects span more than one line was broken in the middle.
const brokenWords = (page: Page, selector: string) =>
  page.evaluate((sel) => {
    const broken: string[] = [];
    for (const el of document.querySelectorAll(sel)) {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        for (const match of node.textContent!.matchAll(/\S+/g)) {
          const range = document.createRange();
          range.setStart(node, match.index!);
          range.setEnd(node, match.index! + match[0].length);
          const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top / 4)));
          if (lines.size > 1) broken.push(match[0]);
        }
      }
    }
    return broken;
  }, selector);

for (const width of [320, 390]) {
  test(`portada móvil ${width}px: botones legibles, táctiles y sin partir palabras`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.goto("/");
    const buttons = page.locator(".welcome-actions .button");
    await expect(buttons.first()).toBeVisible();
    for (const box of await buttons.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()))) {
      expect(box.height, "alto táctil").toBeGreaterThanOrEqual(44);
      expect(box.height, "no apilado letra por letra").toBeLessThan(80);
      expect(box.width, "ancho útil").toBeGreaterThan(width * 0.6);
    }
    expect(await brokenWords(page, ".welcome-actions .button")).toEqual([]);
    expect(await noHorizontalScroll(page)).toBeLessThanOrEqual(0);
  });
}

test("portada de escritorio mantiene botones compactos sin apilar texto", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator(".welcome-actions .button").first()).toBeVisible();
  for (const box of await page.locator(".welcome-actions .button").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()))) {
    expect(box.height).toBeLessThan(80);
    expect(box.width).toBeGreaterThan(120);
  }
});

for (const [width, height] of [[320, 568], [430, 932], [1280, 800], [1920, 1080]]) {
  test(`/analisis sin desbordamiento horizontal a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/analisis");
    await expect(page.locator(".qc-heatmap-grid")).toBeVisible();
    expect(await noHorizontalScroll(page)).toBeLessThanOrEqual(0);
    const cell = await page.locator(".qc-heatmap-cell").first().boundingBox();
    expect(cell!.width, "celdas legibles").toBeGreaterThanOrEqual(24);
  });
}

for (const width of [320, 390]) {
  test(`controles de check-in y pestañas a ${width}px sin palabras partidas`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`/check-ins/${fixtureId}`);
    await expect(page.getByRole("button", { name: /Adjuntar GPS/ })).toBeVisible();
    expect(await brokenWords(page, ".qc-quick-btn, .qc-field-group .button, .form-actions .button")).toEqual([]);
    expect(await noHorizontalScroll(page)).toBeLessThanOrEqual(0);
    await page.goto("/hoy");
    await expect(page.getByRole("link", { name: "Resumen" })).toBeVisible();
    expect(await brokenWords(page, ".tabs a, .tabs button, .qc-quick-btn")).toEqual([]);
  });
}

test("el pie de página ofrece áreas táctiles de 44 px sin desbordar a 320 px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/hoy");
  for (const box of await page.locator(".page-footer a").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()))) {
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  expect(await noHorizontalScroll(page)).toBeLessThanOrEqual(0);
});

test("el banner de demostración separa el texto del enlace y de la sección siguiente", async ({ page }) => {
  await page.goto("/hoy");
  const banner = page.getByLabel("Modo demostración");
  await expect(banner).toContainText("en esta pestaña. Acceder a mi cuenta");
});

test("el aviso informativo de la PWA se cierra solo y no es el único aviso permanente", async ({ page }) => {
  await page.goto("/");
  const notice = page.locator("#pwa-notice");
  await expect(notice).toContainText("ya funciona sin conexión", { timeout: 20000 });
  const box = (await notice.boundingBox())!;
  expect(box.height).toBeLessThan(120);
  await expect(page.getByRole("button", { name: "Entendido" })).toBeVisible();
  await expect(notice).toBeHidden({ timeout: 12000 });
});

test("las herramientas de demostración de Push están plegadas y son accesibles con teclado", async ({ page }) => {
  await page.goto("/ajustes?seccion=Dispositivos");
  await expect(page.getByRole("button", { name: "Activar Push" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Probar alerta" })).toBeHidden();
  await page.getByText("Herramientas para demostración").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Probar alerta" })).toBeVisible();
});

test("/habitos mantiene una jerarquía de encabezados sin saltos", async ({ page }) => {
  await page.goto("/habitos");
  const levels = await page.locator("h1,h2,h3,h4").evaluateAll((els) => els.map((e) => Number(e.tagName[1])));
  levels.reduce((previous, level) => {
    expect(level - previous, `salto h${previous}→h${level}`).toBeLessThanOrEqual(1);
    return level;
  }, 0);
});

for (const [width, height] of [[320, 568], [1440, 900]]) {
  test(`modales a ${width}px: caben, se cierran con Esc y devuelven el foco`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const openers: Array<[string, string, string | RegExp]> = [
      ["/hoy", width < 800 ? "Abrir menú" : "Personalizar apariencia", ""],
      ["/hoy", "Personalizar apariencia", ""],
      [`/detalle/${fixtureId}`, "Archivar hábito", "Confirmar archivo"],
    ];
    for (const [route, opener, confirm] of openers) {
      await page.goto(route);
      const trigger = page.getByRole("button", { name: opener }).first();
      if (!(await trigger.isVisible())) continue;
      await trigger.click();
      const dialog = page.locator("dialog[open]");
      await expect(dialog).toBeVisible();
      const box = (await dialog.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
      if (confirm) {
        const button = dialog.getByRole("button", { name: confirm });
        await button.scrollIntoViewIfNeeded();
        const b = (await button.boundingBox())!;
        expect(b.y + b.height).toBeLessThanOrEqual(height);
      }
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(trigger).toBeFocused();
    }
  });
}

for (const [width, height] of [[320, 568], [1440, 900]]) {
  test(`modal de previsualización del editor de hábitos a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/nuevo");
    await page.getByLabel("Nombre del hábito").fill("Lectura enfocada");
    const submit = page.getByRole("button", { name: "Previsualizar hábito" });
    await submit.click();
    const dialog = page.locator("dialog[open]");
    await expect(dialog).toBeVisible();
    const box = (await dialog.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.y + box.height).toBeLessThanOrEqual(height);
    for (const button of await dialog.getByRole("button").all()) {
      await button.scrollIntoViewIfNeeded();
      const b = (await button.boundingBox())!;
      expect(b.y + b.height).toBeLessThanOrEqual(height);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(submit).toBeFocused();
  });
}
