import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
const web = "/Users/farias/UTXJ/QuantifyIntegradora/Quantify-Core-pwa-movil/apps/web";
const require = createRequire(web + "/package.json");
const { chromium } = require("@playwright/test");
const out = web + "/qa/fase-1-movil";
mkdirSync(out + "/capturas-auditoria", { recursive: true });
const id = "22222222-2222-4222-8222-222222222222";
const routes = ["/", "/auth", "/hoy", "/habitos", "/nuevo", `/detalle/${id}`, `/editar/${id}`, `/check-ins/${id}`,
  "/historial", "/analisis", "/logros", "/sugerencias", "/avisos", "/ajustes", "/ajustes?seccion=Apariencia",
  "/ajustes?seccion=Privacidad", "/ajustes?seccion=Dispositivos", "/instalar", "/conoce", "/ruta-no-existe"];
const widths = [[320, 640], [360, 780], [390, 844], [430, 932], [768, 1024], [1280, 800]];
const base = "http://127.0.0.1:4195";
const exe = process.env.HOME + "/Library/Caches/ms-playwright/chromium-1254/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const launch = () => chromium.launch({ executablePath: exe });
const results = [];
for (const [w, h] of widths) {
  for (const theme of ["light", "dark"]) {
   for (let b = 0; b < routes.length; b += 5) {
    const browser = await launch();
    const batch = routes.slice(b, b + 5);
    const mobile = w < 768;
    const ctx = await browser.newContext({
      viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1,
      colorScheme: theme, reducedMotion: "reduce",
    });
    await ctx.addInitScript(() => sessionStorage.setItem("qc_demo_mode", "explicit"));
    const page = await ctx.newPage();
    const errs = [];
    page.on("pageerror", (e) => errs.push("pageerror: " + e.message));
    page.on("console", (m) => { if (m.type() === "error") errs.push("console: " + m.text().slice(0, 160)); });
    for (const route of batch) {
      errs.length = 0;
      try {
        await page.goto(base + route, { waitUntil: "load" });
        await page.waitForTimeout(500);
        await page.evaluate(() => document.fonts.ready);
        const m = await page.evaluate(() => {
          const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
            return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
          const small = [], tiny = new Map();
          for (const el of document.querySelectorAll("a[href],button,input:not([type=hidden]),select,textarea,[role=button],[role=tab],summary")) {
            if (!vis(el)) continue;
            const r = el.getBoundingClientRect();
            if (r.height < 44 || r.width < 44) small.push((el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 30) + ` ${Math.round(r.width)}x${Math.round(r.height)}`);
          }
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          let n = 0, textNodes = 0;
          while ((n = walker.nextNode())) {
            if (!n.textContent.trim()) continue;
            const el = n.parentElement; if (!el || !vis(el)) continue;
            textNodes++;
            const fs = parseFloat(getComputedStyle(el).fontSize);
            if (fs < 12) tiny.set(fs, (tiny.get(fs) || 0) + 1);
          }
          const over = [];
          for (const el of document.querySelectorAll("body *")) {
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.right > innerWidth + 1 && vis(el) && over.length < 4) over.push(el.tagName.toLowerCase() + "." + String(el.className).slice(0, 30));
          }
          return { scrollW: document.documentElement.scrollWidth, innerW: innerWidth, h1: document.querySelectorAll("h1").length,
            small: small.length, smallSample: small.slice(0, 5), interactive: document.querySelectorAll("a[href],button,input,select,textarea").length,
            tiny: Object.fromEntries(tiny), textNodes, overflowEls: over, docH: document.documentElement.scrollHeight, sceneTop: Math.round(document.querySelector('.island-scene')?.getBoundingClientRect().top ?? -1),
            nav: !!document.querySelector(".island-mobile-nav") && vis(document.querySelector(".island-mobile-nav")) };
        });
        const name = `${w}-${theme}-${route.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "inicio"}`
          .replace(id, "ID");
        if (w === 390 || w === 1280 || w === 320) await page.screenshot({ path: `${out}/capturas-auditoria/${name}.png`, fullPage: false });
        results.push({ w, theme, route, ...m, errs: [...errs] });
      } catch (e) { results.push({ w, theme, route, fail: String(e).slice(0, 120) }); }
    }
    await browser.close().catch(() => {});
   }
  }
}
writeFileSync(out + "/auditoria-bruta.json", JSON.stringify(results, null, 1));
console.log("done", results.length);
