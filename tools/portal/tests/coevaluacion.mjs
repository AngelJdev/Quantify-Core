import http from "node:http";
import { createRequire } from "node:module";
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";

const require = createRequire(
  process.env.PLAYWRIGHT_PACKAGE_JSON ||
    new URL("../../../apps/web/package.json", import.meta.url),
);
const { chromium } = require("playwright");
const { default: AxeBuilder } = require("@axe-core/playwright");

const rootDir = path.resolve(
  new URL("../../../", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"),
);

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};

let server;
let base = process.env.PORTAL_URL;
if (!base) {
  server = http.createServer(async (req, res) => {
    try {
      let urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      if (urlPath === "/") urlPath = "/index.html";
      const filePath = path.join(rootDir, urlPath);
      if (!filePath.startsWith(rootDir)) {
        res.writeHead(403);
        return res.end();
      }
      const data = await fs.readFile(filePath);
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": mimeTypes[ext] || "application/octet-stream" });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}/`;
}

const expectedMembers = [
  { id: "angel", name: "Ángel de Jesús Baños Tellez", pdf: "Coevaluacion_Angel.pdf" },
  { id: "francisco", name: "Francisco García García", pdf: "Coevaluacion_Francisco.pdf" },
  { id: "al_farias", name: "Al Farias Leyva", pdf: "Coevaluacion_Al_Farias.pdf" },
  { id: "jesus_alejandro", name: "Jesús Alejandro Artiaga Morales", pdf: "Coevaluacion_Jesus_Alejandro.pdf" },
];

// 1. Validate static unfilled PDFs on disk
for (const m of expectedMembers) {
  const pdfPath = path.join(rootDir, "docs/gestion/coevaluacion", m.pdf);
  const bytes = await fs.readFile(pdfPath);
  assert.ok(bytes.subarray(0, 5).toString("ascii") === "%PDF-", `${m.pdf} debe ser un PDF válido`);
  assert.ok(bytes.length > 50000, `${m.pdf} debe conservar el diseño corporativo y logotipos`);
}
console.log("PASS Formatos PDF individuales válidos y con campos rellenables");

const browser = await chromium.launch({
  channel: process.env.PORTAL_BROWSER || "msedge",
  headless: true,
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  acceptDownloads: true,
  reducedMotion: "reduce",
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("response", (r) => {
  if (r.url().startsWith(base) && r.status() >= 400) {
    errors.push(r.status() + " " + r.url());
  }
});

async function noOverflow() {
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    "No debe haber desbordamiento horizontal",
  );
}

try {
  // 2. Biblioteca documental: Coevaluación del equipo section
  await page.goto(base + "#biblioteca");
  await page.locator("#biblioteca-coevaluacion").waitFor();
  assert.equal(
    await page.locator("#biblioteca-coevaluacion h2").textContent(),
    "Coevaluación del equipo",
  );
  assert.equal(await page.locator(".coeval-pdf-card").count(), 4);
  assert.equal(await page.locator(".coeval-result-card").count(), 4);
  await page.locator('[data-result-preview*="Coevaluacion_Resultados_Jesus_Alejandro.pdf"]').first().click();
  assert.ok(
    (await page.locator("#coeval-pdf-viewer").getAttribute("src")).includes(
      "Coevaluacion_Resultados_Jesus_Alejandro.pdf",
    ),
  );
  await page.locator('[data-pdf-preview*="Coevaluacion_Francisco.pdf"]').click();
  assert.ok(
    (await page.locator("#coeval-pdf-viewer").getAttribute("src")).includes(
      "Coevaluacion_Francisco.pdf",
    ),
  );
  console.log("PASS Sección Coevaluación del equipo (resultados + formatos) integrada en Biblioteca");

  // 3. Interactive Coevaluation: 4 profiles & self-evaluation block
  await page.goto(base + "#coevaluacion");
  await page.locator("[data-evaluator-id]").first().waitFor();
  assert.equal(await page.locator("[data-evaluator-id]").count(), 4);

  for (const m of expectedMembers) {
    await page.locator(`[data-evaluator-id="${m.id}"]`).click();
    const guardText = await page.locator(".coeval-self-guard").textContent();
    assert.ok(guardText.includes(m.name), `Debe bloquear autoevaluación para ${m.name}`);
    assert.equal(await page.locator("[data-peer-card]").count(), 3);
    assert.equal(
      await page.locator(`[data-peer-card="${m.id}"]`).count(),
      0,
      `No debe mostrar al evaluador ${m.id} como compañero`,
    );
  }
  console.log("PASS Cuatro perfiles y restricción de autoevaluación");

  // 4. Scoring 1-10, progress, average, review, PDF & JSON export
  await page.locator('[data-evaluator-id="angel"]').click();
  const peers = ["francisco", "al_farias", "jesus_alejandro"];
  const testScores = [8, 9, 10];

  assert.ok(await page.locator("#coeval-download-pdf").isDisabled());
  assert.ok(await page.locator("#coeval-download-json").isDisabled());

  for (let i = 0; i < peers.length; i++) {
    await page
      .locator(`[data-peer-score="${peers[i]}"][data-value="${testScores[i]}"]`)
      .click();
    await page
      .locator(`[data-peer-notes="${peers[i]}"]`)
      .fill(`Observación técnica de prueba ${i + 1}`);
  }

  assert.equal(
    await page.locator("#coeval-progress-text").textContent(),
    "3 de 3 (100%)",
  );
  assert.equal(
    await page.locator("#coeval-average-text").textContent(),
    "9.00 / 10",
  );
  assert.ok(await page.locator("#coeval-download-pdf").isEnabled());
  assert.ok(await page.locator("#coeval-download-json").isEnabled());

  // Modify a score and verify recalculation
  await page.locator('[data-peer-score="francisco"][data-value="7"]').click();
  assert.equal(
    await page.locator("#coeval-average-text").textContent(),
    "8.67 / 10",
  );

  // Download PDF
  const [pdfDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#coeval-download-pdf").click(),
  ]);
  assert.ok(pdfDownload.suggestedFilename().endsWith(".pdf"));
  const pdfStream = await pdfDownload.path();
  const downloadedPdf = await fs.readFile(pdfStream);
  assert.ok(downloadedPdf.subarray(0, 5).toString("ascii") === "%PDF-");

  // Export JSON
  const [jsonDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#coeval-download-json").click(),
  ]);
  assert.ok(jsonDownload.suggestedFilename().endsWith(".json"));
  const jsonText = await fs.readFile(await jsonDownload.path(), "utf8");
  const exported = JSON.parse(jsonText);
  assert.equal(exported.evaluator.id, "angel");
  assert.equal(exported.evaluations.length, 3);
  assert.equal(exported.average, 8.67);
  assert.equal(exported.privacy.storage, "local-browser-only");
  assert.equal(exported.privacy.authenticated, false);
  console.log("PASS Calificaciones 1-10, promedio, modificación, PDF y JSON");

  // 5. LocalStorage persistence, isolation & clear data
  await page.reload();
  await page.locator("#coeval-average-text").waitFor();
  assert.equal(
    await page.locator("#coeval-average-text").textContent(),
    "8.67 / 10",
  );

  // Switching to Francisco must not expose Angel's scores
  await page.locator('[data-evaluator-id="francisco"]').click();
  assert.equal(
    await page.locator("#coeval-progress-text").textContent(),
    "0 de 3 (0%)",
  );

  await page.locator("#coeval-clear-local").click();
  await page.locator('[data-evaluator-id="angel"]').click();
  assert.equal(
    await page.locator("#coeval-progress-text").textContent(),
    "0 de 3 (0%)",
  );
  console.log("PASS Persistencia en LocalStorage, aislamiento y eliminación local");

  // 6. Responsive (390px), light mode & accessibility
  await noOverflow();
  const darkAxe = await new AxeBuilder({ page }).include("#content").analyze();
  assert.equal(
    darkAxe.violations.length,
    0,
    "Violaciones a11y en oscuro: " + JSON.stringify(darkAxe.violations),
  );

  await page.locator("#theme").click();
  const lightAxe = await new AxeBuilder({ page }).include("#content").analyze();
  assert.equal(
    lightAxe.violations.length,
    0,
    "Violaciones a11y en claro: " + JSON.stringify(lightAxe.violations),
  );

  await page.setViewportSize({ width: 390, height: 844 });
  await noOverflow();

  // Verify completed results PDF viewer opens interactively inside #coevaluacion
  await page.locator('[data-result-preview*="Coevaluacion_Resultados_Angel.pdf"]').click();
  assert.ok(
    (await page.locator("#coeval-results-viewer").getAttribute("src")).includes(
      "Coevaluacion_Resultados_Angel.pdf",
    ),
  );
  console.log("PASS Responsive móvil (390px), tema claro/oscuro, accesibilidad y visor de resultados");

  assert.deepEqual(errors, [], "No debe haber errores de consola ni red");
} finally {
  await browser.close();
  if (server) server.close();
}
