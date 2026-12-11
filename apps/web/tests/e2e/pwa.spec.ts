import { expect, test } from "@playwright/test";
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { resolve, extname, sep } from "node:path";

test("manifiesto, shell offline y exclusión de identidad/API", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve) => navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true }));
    }
  });
  await expect(page.locator("#pwa-notice")).toBeVisible();
  await expect(page.locator("#pwa-notice")).toHaveCSS("position", "fixed");
  const manifest = await (await page.request.get("/manifest.webmanifest")).json();
  expect(manifest.display).toBe("standalone");
  expect(manifest.lang).toBe("es-MX");
  expect(Array.isArray(manifest.shortcuts)).toBe(true);
  expect(manifest.icons.map((icon: { sizes: string }) => icon.sizes)).toContain("512x512");
  for (const icon of manifest.icons) {
    const response = await page.request.get(`/${icon.src}`);
    expect(response.headers()["content-type"]).toContain("image/png");
  }
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Lo que haces/i);
  await page.goto("/instalar");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tu espacio, a un toque.");
  await expect(page.getByText("Pantallas disponibles", { exact: true })).toBeVisible();
  await expect(page.getByText(/operaciones de cuenta necesitan conexión/i)).toBeVisible();
  for (const path of ["/login", "/registro", "/recuperar", "/conoce", "/equipo"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
  await page.goto("/conexion");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hábitos de tu cuenta");
  await expect(page.getByText(/Falta configurar/)).toBeVisible();
  const blocked = await context.newPage();
  await expect(blocked.goto("/auth/callback?code=synthetic&state=test")).rejects.toThrow();
  await blocked.close();
  const outcomes = await page.evaluate(async () => {
    const results = [];
    for (const path of ["/api/v1/me", "/auth/callback?code=synthetic&state=test", "/realms/quantify", "/hoy?code=synthetic"]) {
      try { await fetch(path); results.push("unexpected-response"); }
      catch { results.push("network-only"); }
    }
    const keys = (await Promise.all((await caches.keys()).map(async (key) =>
      (await (await caches.open(key)).keys()).map((r) => r.url)))).flat();
    return { results, keys };
  });
  expect(outcomes.results).toEqual(Array(4).fill("network-only"));
  expect(outcomes.keys.some((url) => /\/api\/|\/auth\/|\/realms\/|[?&]code=/.test(url))).toBe(false);
  await context.setOffline(false);
});

test("la primera visita sin red no afirma soporte instalado", async ({ context, page }) => {
  await context.setOffline(true);
  await expect(page.goto("/hoy")).rejects.toThrow();
  expect(context.serviceWorkers()).toHaveLength(0);
});

test("una actualización real conserva borradores hasta confirmar cada ventana", async ({ page, context }) => {
  const root = resolve("dist");
  let version = 1;
  // Isolated static hosting fixture; no business API or user data.
  const server = createServer((request, response) => {
    let file = resolve(root, `.${new URL(request.url!, "http://localhost").pathname}`);
    if (file !== root && !file.startsWith(root + sep)) { response.writeHead(404).end(); return; }
    if (!existsSync(file) || file === root) file = resolve(root, "index.html");
    const mime: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webp": "image/webp" };
    response.writeHead(200, { "Content-Type": mime[extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
    const body = readFileSync(file);
    response.end(file === resolve(root, "sw.js") ? Buffer.concat([body, Buffer.from(`\n// fixture-version-${version}`)]) : body);
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  try {
    const address = server.address() as { port: number };
    await page.goto(`http://127.0.0.1:${address.port}/`);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) await new Promise<void>((done) =>
        navigator.serviceWorker.addEventListener("controllerchange", () => done(), { once: true }));
    });
    await page.getByLabel("Tu nombre", { exact: true }).fill("Borrador antes de actualizar");
    const other = await context.newPage();
    await other.goto(`http://127.0.0.1:${address.port}/`);
    await other.getByLabel("Tu nombre", { exact: true }).fill("Borrador en otra ventana");
    // A pending check-in in the real outbox database (same schema as checkinOutbox.ts, synthetic data).
    await page.evaluate(() => new Promise<void>((done, fail) => {
      const open = indexedDB.open("quantify-checkin-outbox", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("commands", { keyPath: "id" });
      open.onerror = () => fail(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction("commands", "readwrite");
        tx.objectStore("commands").put({ id: "synthetic-pending", owner: "synthetic-owner", habitId: "synthetic-habit", createdAt: 1, attempts: 0, state: "pending",
          command: { clientEventId: "synthetic-pending", businessDate: "2026-12-11", occurredAt: "2026-12-11T15:00:00Z", timeZone: "America/Mexico_City", value: 15, expectedVersion: 0 } });
        tx.oncomplete = () => { open.result.close(); done(); };
        tx.onerror = () => fail(tx.error);
      };
    }));
    version = 2;
    await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update(); });
    // Workbox emits `waiting` ~200 ms after `installed` (later in background tabs). Applying the
    // update in `page` first would activate the worker before `other` was ever notified.
    await expect(other.getByRole("button", { name: "Revisar actualización" })).toBeVisible();
    await page.getByRole("button", { name: "Revisar actualización" }).click();
    await page.getByRole("button", { name: "Conservar cambios" }).click();
    await expect(page.getByLabel("Tu nombre", { exact: true })).toHaveValue("Borrador antes de actualizar");
    await page.getByRole("button", { name: "Revisar actualización" }).click();
    await page.getByRole("button", { name: "Descartar y actualizar" }).click();
    await expect(page.getByLabel("Tu nombre", { exact: true })).toHaveValue("");
    await expect(other.getByLabel("Tu nombre", { exact: true })).toHaveValue("Borrador en otra ventana");
    await other.getByRole("button", { name: "Revisar actualización" }).click();
    await other.getByRole("button", { name: "Descartar y actualizar" }).click();
    await expect(other.getByLabel("Tu nombre", { exact: true })).toHaveValue("");
    // Drafts are discarded on confirmation; pending commands are not: they survive the worker update.
    const pending = await other.evaluate(() => new Promise<unknown>((done, fail) => {
      const open = indexedDB.open("quantify-checkin-outbox", 1);
      open.onerror = () => fail(open.error);
      open.onsuccess = () => {
        const read = open.result.transaction("commands").objectStore("commands").get("synthetic-pending");
        read.onsuccess = () => { open.result.close(); done(read.result); };
        read.onerror = () => fail(read.error);
      };
    }));
    expect(pending).toMatchObject({ id: "synthetic-pending", state: "pending", command: { value: 15, expectedVersion: 0 } });
    await other.close();
  } finally { await new Promise<void>((done, reject) => server.close((error) => error ? reject(error) : done())); }
});

test("Network First: health público usa la red, cae a una copia etiquetada y no guarda solicitudes autenticadas", async ({ page }) => {
  const root = resolve("dist");
  let backend: "up" | "down" = "up";
  // Isolated static hosting fixture with a synthetic health endpoint; no business API or user data.
  const server = createServer((request, response) => {
    const path = new URL(request.url!, "http://localhost").pathname;
    if (path === "/api/v1/health/ready") {
      if (backend === "down") { request.socket.destroy(); return; }
      response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" }).end('{"status":"ok"}');
      return;
    }
    let file = resolve(root, `.${path}`);
    if (file !== root && !file.startsWith(root + sep)) { response.writeHead(404).end(); return; }
    if (!existsSync(file) || file === root) file = resolve(root, "index.html");
    const mime: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webp": "image/webp" };
    response.writeHead(200, { "Content-Type": mime[extname(file)] || "application/octet-stream", "Cache-Control": "no-store" }).end(readFileSync(file));
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  try {
    await page.goto(`http://127.0.0.1:${(server.address() as { port: number }).port}/`);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) await new Promise<void>((done) =>
        navigator.serviceWorker.addEventListener("controllerchange", () => done(), { once: true }));
    });
    const probe = (headers?: Record<string, string>) => page.evaluate(async (init) => {
      try {
        const response = await fetch("/api/v1/health/ready", { headers: init, credentials: "omit" });
        return { status: response.status, cache: response.headers.get("x-quantify-cache"), body: await response.text() };
      } catch { return "network-error" as const; }
    }, headers);
    const cached = () => page.evaluate(async () =>
      (await (await caches.open("quantify-api-reads-v2")).keys()).map((request) => new URL(request.url).pathname));

    expect(await probe()).toEqual({ status: 200, cache: null, body: '{"status":"ok"}' });
    await expect.poll(cached).toEqual(["/api/v1/health/ready"]);

    backend = "down";
    expect(await probe()).toEqual({ status: 200, cache: "hit", body: '{"status":"ok"}' });
    // Authenticated requests never match the route, so a cached copy is never offered for them.
    expect(await probe({ Authorization: "Bearer synthetic-test-value" })).toBe("network-error");

    backend = "up";
    expect(await probe()).toEqual({ status: 200, cache: null, body: '{"status":"ok"}' });
    expect(await probe({ Authorization: "Bearer synthetic-test-value" })).toMatchObject({ status: 200, cache: null });
    expect(await cached()).toEqual(["/api/v1/health/ready"]);
  } finally { await new Promise<void>((done, reject) => server.close((error) => error ? reject(error) : done())); }
});
