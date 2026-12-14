import { chromium, expect, test as base } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// Chrome only registers with its push service in a persistent, non-automated profile.
const test = base.extend({
  context: async ({ baseURL, permissions }, use) => {
    const dir = mkdtempSync(join(tmpdir(), "quantify-push-profile-"));
    const context = await chromium.launchPersistentContext(dir, {
      channel: "chrome", headless: false, baseURL, permissions, ignoreDefaultArgs: ["--enable-automation"],
    });
    await use(context);
    await context.close();
    rmSync(dir, { recursive: true, force: true });
  },
  page: async ({ context }, use) => { await use(await context.newPage()); },
});

const sender = resolve("../../tools/push-demo/send.mjs");

async function openDevices(page: import("@playwright/test").Page) {
  await page.goto("/demo");
  await page.goto("/ajustes?seccion=Dispositivos");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise<void>((done) =>
      navigator.serviceWorker.addEventListener("controllerchange", () => done(), { once: true }));
  });
}
const shown = (page: import("@playwright/test").Page) => page.evaluate(async () =>
  (await (await navigator.serviceWorker.ready).getNotifications({ tag: "quantify-push-remote" })).map((n) => ({ title: n.title, url: n.data?.url })));

test("Push real: suscripción, envío remoto, recepción en el SW y cancelación", async ({ page }) => {
  await openDevices(page);
  await page.getByRole("button", { name: "Activar Push" }).click();
  await expect(page.getByRole("button", { name: "Cancelar suscripción" })).toBeVisible({ timeout: 30000 });
  await page.getByText("Herramientas para demostración").click();
  await expect(page.getByRole("button", { name: "Copiar suscripción" })).toBeVisible();

  const subscription = await page.evaluate(async () => (await (await navigator.serviceWorker.ready).pushManager.getSubscription())?.toJSON());
  expect(subscription?.endpoint).toMatch(/^https:\/\//);
  expect(subscription?.keys?.p256dh && subscription?.keys?.auth).toBeTruthy();

  // Subscription stays in the OS temp dir for this run only; never in the repository.
  const dir = mkdtempSync(join(tmpdir(), "qc-push-"));
  const file = join(dir, "subscription.json");
  try {
    writeFileSync(file, JSON.stringify(subscription), { mode: 0o600 });
    const out = execFileSync("node", [sender, "--subscription", file, "--title", "Quantify · Push remoto (prueba E2E)", "--url", "/hoy"], { encoding: "utf8" });
    expect(out).toMatch(/HTTP 201/);
    await expect.poll(() => shown(page), { timeout: 30000 }).toEqual([{ title: "Quantify · Push remoto (prueba E2E)", url: "/hoy" }]);

    await page.getByRole("button", { name: "Cancelar suscripción" }).click();
    await expect.poll(() => page.evaluate(async () => (await (await navigator.serviceWorker.ready).pushManager.getSubscription()) === null)).toBe(true);
    await expect(page.getByRole("button", { name: "Copiar suscripción" })).toHaveCount(0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test.describe("permiso denegado", () => {
  test.use({ permissions: [] });
  test("no suscribe y muestra el motivo", async ({ page, context }) => {
    await context.grantPermissions([]);
    await openDevices(page);
    await page.evaluate(() => { Notification.requestPermission = async () => "denied"; });
    await page.getByRole("button", { name: "Activar Push" }).click();
    await expect(page.getByText(/denegado o bloqueado/).first()).toBeVisible();
    expect(await page.evaluate(async () => (await (await navigator.serviceWorker.ready).pushManager.getSubscription()))).toBeNull();
  });
});
