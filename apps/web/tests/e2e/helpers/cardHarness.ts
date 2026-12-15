import { build } from "vite";
import type { Page } from "@playwright/test";

// Empaqueta el dibujo de tarjetas con Vite (ya es dependencia del proyecto) para ejecutarlo en la página con datos arbitrarios.
let bundle: string | undefined;
export async function loadCardHarness(page: Page) {
  if (!bundle) {
    const out = (await build({
      configFile: false,
      logLevel: "silent",
      build: {
        write: false,
        minify: false,
        lib: { entry: "src/features/share/renderCard.ts", name: "QCCards", formats: ["iife"], fileName: "cards" },
      },
    })) as unknown as Array<{ output: Array<{ code?: string }> }>;
    bundle = out[0].output[0].code!;
  }
  await page.addScriptTag({ content: bundle });
}
