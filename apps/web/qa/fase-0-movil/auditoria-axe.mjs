import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const web = "/Users/farias/UTXJ/QuantifyIntegradora/Quantify-Core-pwa-movil/apps/web";
const require = createRequire(web + "/package.json");
const { chromium } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const exe = process.env.HOME + "/Library/Caches/ms-playwright/chromium-1254/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const id = "22222222-2222-4222-8222-222222222222";
const routes = ["/hoy","/habitos","/nuevo",`/detalle/${id}`,`/check-ins/${id}`,"/historial","/analisis","/logros","/sugerencias","/avisos","/amigos","/ajustes","/ajustes?seccion=Apariencia","/ajustes?seccion=Privacidad","/ajustes?seccion=Dispositivos","/instalar","/auth","/"];
const browser = await chromium.launch({ executablePath: exe });
const out = [];
for (const theme of ["light","dark"]) {
  const ctx = await browser.newContext({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true, deviceScaleFactor:2, colorScheme:theme, reducedMotion:"reduce" });
  await ctx.addInitScript(() => sessionStorage.setItem("qc_demo_mode","explicit"));
  const page = await ctx.newPage();
  for (const route of routes) {
    await page.goto("http://127.0.0.1:4190"+route); await page.waitForTimeout(600);
    const ax = await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
    const m = await page.evaluate(() => {
      const h1 = document.querySelector("h1"); const nav = document.querySelector(".island-mobile-nav");
      const lastBottom = Math.max(0, ...[...document.querySelectorAll("main *")].map(e => e.getBoundingClientRect().bottom + scrollY));
      return { h1Bottom: h1 ? Math.round(h1.getBoundingClientRect().bottom + scrollY) : null, navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null,
        navH: nav ? Math.round(nav.getBoundingClientRect().height) : null, docH: document.documentElement.scrollHeight, lastBottom: Math.round(lastBottom),
        inputsUnder16: [...document.querySelectorAll("input,select,textarea")].filter(e => parseFloat(getComputedStyle(e).fontSize) < 16 && e.getBoundingClientRect().width>0).length,
        noInputmode: [...document.querySelectorAll("input[type=text],input[type=number],input:not([type])")].filter(e=>!e.getAttribute("inputmode")&&e.getBoundingClientRect().width>0).length,
        noAutocomplete: [...document.querySelectorAll("input[type=email],input[type=password],input[type=text]")].filter(e=>!e.getAttribute("autocomplete")&&e.getBoundingClientRect().width>0).length };
    });
    out.push({ theme, route, axe: ax.violations.map(v => ({id:v.id, impact:v.impact, n:v.nodes.length})), ...m });
  }
  await ctx.close();
}
await browser.close();
writeFileSync(web + "/qa/fase-0-movil/axe-y-metricas-390.json", JSON.stringify(out,null,1));
for (const o of out) console.log(o.theme.padEnd(5), o.route.slice(0,30).padEnd(30), "axe:", JSON.stringify(o.axe), "h1Bottom", o.h1Bottom, "navH", o.navH, "inp<16:", o.inputsUnder16, "noInputmode:", o.noInputmode, "noAutocomplete:", o.noAutocomplete);
