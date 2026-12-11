import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

const url = new URL(process.env.QC_DEPLOYED_URL || "https://quantify-core-pwa.vercel.app");
if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) {
  throw new Error("QC_DEPLOYED_URL debe ser un origen HTTPS público sin credenciales.");
}
export default defineConfig({
  ...base,
  testMatch: "pwa.spec.ts",
  grep: /manifiesto, shell offline|la primera visita sin red/,
  webServer: undefined,
  outputDir: "./test-results/deployed",
  use: { ...base.use, baseURL: url.origin },
});
