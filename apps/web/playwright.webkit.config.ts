import { defineConfig } from "@playwright/test";

// Cobertura WebKit (motor de Safari). Es emulación sobre macOS: no sustituye a Safari de iOS en un iPhone real.
// Uso: npm run test:e2e:webkit
export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: process.env.QC_WEBKIT_ALL ? /.*\.spec\.ts/ : /mobile-(foundations|navigation|today|habits|progress|history|achievements)\.spec\.ts/,
  outputDir: "./test-results/webkit",
  workers: 1,
  timeout: 120000,
  use: {
    baseURL: "http://127.0.0.1:4181",
    browserName: "webkit",
    headless: true,
    // El Service Worker no se registra en el WebKit de Playwright sobre http://127.0.0.1 ("access control checks"):
    // estas pruebas validan diseño y componentes, no el SW, que se comprueba con Chromium.
    serviceWorkers: "block",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 4181 --strictPort",
    url: "http://127.0.0.1:4181",
    reuseExistingServer: false,
  },
});
