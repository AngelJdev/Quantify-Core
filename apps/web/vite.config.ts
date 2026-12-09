import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vite";
import { fileURLToPath, URL } from "node:url";
import { readFileSync } from "node:fs";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "recover-legacy-development-shell",
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          const path = request.url?.split("?")[0];
          if (path === "/src/main.tsx") {
            response.writeHead(307, {
              Location: "/src/app/main.tsx",
              "Cache-Control": "no-store",
            });
            response.end();
            return;
          }
          // Earlier prototypes registered a dev SW. Disabling new registration does
          // not retire one that already controls the browser's cached HTML.
          if (
            (path === "/dev-sw.js" || path === "/sw.js") &&
            request.headers["service-worker"] === "script"
          ) {
            response.writeHead(200, {
              "Content-Type": "text/javascript",
              "Cache-Control": "no-store",
              "Service-Worker-Allowed": "/",
            });
            response.end(`
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil((async () => {
  await self.clients.claim();
  await self.registration.unregister();
  for (const client of await self.clients.matchAll({ type: "window" })) {
    const url = new URL(client.url);
    if (url.origin !== self.location.origin || url.pathname.startsWith("/auth/") ||
        ["code", "state", "access_token", "id_token"].some(key => url.searchParams.has(key))) continue;
    await client.navigate(client.url);
  }
})()));
`);
            return;
          }
          next();
        });
      },
    },
    VitePWA({
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",
      registerType: "prompt",
      injectRegister: false,
      includeAssets: ["icon.svg", "apple-touch-icon.png", "robots.txt"],
      manifest: {
        id: "/",
        name: "Quantify Core · Hábitos y Constancia",
        short_name: "Quantify",
        description:
          "Aplicación Web Progresiva para registrar hábitos con evidencia, gráficas semanales/mensuales, 36 logros y sincronización offline.",
        lang: "es-MX",
        theme_color: "#275BC0",
        background_color: "#0B0F17",
        display: "standalone",
        orientation: "portrait-primary",
        start_url: "/",
        scope: "/",
        categories: ["productivity", "health", "lifestyle"],
        icons: [
          {
            src: "pwa-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "pwa-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "pwa-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
        shortcuts: [
          {
            name: "Mi rutina de hoy",
            short_name: "Hoy",
            description: "Registrar avances rápidos en tus hábitos de hoy",
            url: "/hoy",
            icons: [{ src: "pwa-192.png", sizes: "192x192", type: "image/png" }],
          },
          {
            name: "Gráficas y análisis",
            short_name: "Análisis",
            description: "Consultar gráficas semanales, mensuales y mapa de calor",
            url: "/analisis",
            icons: [{ src: "pwa-192.png", sizes: "192x192", type: "image/png" }],
          },
          {
            name: "Centro de logros",
            short_name: "Logros",
            description: "Explorar tus 36 medallas y puntos XP",
            url: "/logros",
            icons: [{ src: "pwa-192.png", sizes: "192x192", type: "image/png" }],
          },
        ],
      },
      injectManifest: {
        globPatterns: ["**/*.{js,css,html,svg,woff2,png,jpeg,webp,txt}"],
        globIgnores: ["**/*.apk"],
      },
      devOptions: { enabled: false },
    }),
    {
      name: "canonical-inter-license",
      generateBundle() {
        this.emitFile({
          type: "asset",
          fileName: "inter-license.txt",
          source: readFileSync(
            new URL("../../docs/GUI/assets/inter-license.txt", import.meta.url),
            "utf8",
          ),
        });
      },
    },
  ],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    host: "localhost",
    watch:
      process.env.QC_DOCKER_POLLING === "1"
        ? { usePolling: true, interval: 500 }
        : undefined,
    headers: { "Cache-Control": "no-store" },
    fs: {
      allow: [
        ".",
        "../../docs/GUI/assets",
        "../../docs/GUI/identidad/guia/modelo.json",
        "../../packages/design-tokens",
        "../../assets/images",
      ],
    },
  },
  preview: { headers: { "Cache-Control": "no-store" } },
});
