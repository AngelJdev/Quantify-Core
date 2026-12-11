import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

// Real Web Push check: needs internet (the browser vendor's push service), a build made with
// VITE_VAPID_PUBLIC_KEY and the local sender keys in tools/push-demo/.local. Not part of test:e2e.
export default defineConfig({
  ...base,
  testDir: "./tests/push-real",
  // A fresh Chrome profile sometimes needs a second try to register with its push service.
  retries: 2,
  outputDir: "./test-results/push-real",
  use: { ...base.use, baseURL: "http://127.0.0.1:4181", permissions: ["notifications"],
    // Chrome refuses push subscriptions while it reports being automated.
    headless: false,
    launchOptions: { ignoreDefaultArgs: ["--enable-automation"] },
  },
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 4181 --strictPort",
    url: "http://127.0.0.1:4181",
    reuseExistingServer: false,
  },
});
