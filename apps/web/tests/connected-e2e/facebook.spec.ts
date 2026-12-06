import { expect, test, type Page } from "@playwright/test";
import { createHash } from "node:crypto";

const issuer = "http://localhost:8180/realms/quantify";
const api = "http://localhost:3000/api/v1";
const profile = {
  id: "11111111-1111-4111-8111-111111111111",
  timeZone: "UTC", roles: ["user"], status: "active",
};

async function broker(page: Page, outcome: "ok" | "cancel" | "invalid-nonce", provider: "facebook" | "google" = "facebook") {
  let calls = 0;
  await page.route("https://accounts.google.com/**", (route) => route.abort());
  await page.route(`${issuer}/protocol/openid-connect/**`, async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/auth")) {
      expect(url.searchParams.get("kc_idp_hint")).toBe(provider);
      expect(url.searchParams.get("code_challenge_method")).toBe("S256");
      expect(url.searchParams.get("client_id")).toBe("quantify-web");
      const callback = new URL(url.searchParams.get("redirect_uri")!);
      const state = url.searchParams.get("state")!;
      const nonce = url.searchParams.get("nonce")!;
      const challenge = url.searchParams.get("code_challenge")!;
      await page.route(`${issuer}/protocol/openid-connect/token`, async (tokenRoute) => {
        calls++;
        const body = new URLSearchParams(tokenRoute.request().postData()!);
        expect(body.get("grant_type")).toBe("authorization_code");
        expect(body.get("redirect_uri")).toBe("http://localhost:5173/auth/callback");
        expect(createHash("sha256").update(body.get("code_verifier")!).digest("base64url")).toBe(challenge);
        const claims = {
          sub: "facebook-fixture-subject",
          exp: Math.floor(Date.now() / 1000) + 600,
          nonce: outcome === "invalid-nonce" ? "different" : nonce,
          email: "facebook-fixture@example.invalid",
          name: "Perfil de prueba",
          realm_access: { roles: ["user"] },
        };
        const token = `synthetic.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.synthetic`;
        await tokenRoute.fulfill({ json: { access_token: token, id_token: token, refresh_token: "synthetic-refresh" } });
      });
      callback.searchParams.set("state", state);
      if (outcome === "cancel") callback.searchParams.set("error", "access_denied");
      else callback.searchParams.set("code", "synthetic-code");
      return route.fulfill({ status: 302, headers: { Location: callback.href } });
    }
    if (url.pathname.endsWith("/logout")) return route.fulfill({ status: 204 });
    return route.abort();
  });
  return () => calls;
}

for (const initial of ["existing", "new", "suspended", "unavailable", "habits-unavailable"] as const) {
  test(`Facebook: perfil ${initial} y un solo canje del código`, async ({ page }) => {
    const tokenCalls = await broker(page, "ok");
    let provisioned = false;
    let writes = 0;
    let habitReads = 0;
    await page.route(`${api}/**`, async (route) => {
      const request = route.request();
      const resource = new URL(request.url()).pathname;
      expect(request.headers().authorization).toMatch(/^Bearer /);
      if (resource.endsWith("/me")) {
        if (request.method() === "POST") {
          writes++;
          expect(request.headers()["idempotency-key"]).toMatch(/^[\da-f-]{36}$/);
          expect(request.postDataJSON().timeZone).toBeTruthy();
          if (initial === "suspended") return route.fulfill({ status: 403, json: { code: "PROFILE_NOT_ACTIVE" } });
          provisioned = true;
          return route.fulfill({ status: 201, json: profile });
        }
        if (initial === "unavailable") return route.fulfill({ status: 503, json: { code: "DEPENDENCY_UNAVAILABLE" } });
        return initial === "existing" || initial === "habits-unavailable" || provisioned
          ? route.fulfill({ json: profile })
          : route.fulfill({ status: 403, json: { code: "PROFILE_NOT_ACTIVE" } });
      }
      // No sample habit or other mutation on login.
      expect(request.method()).toBe("GET");
      if (resource.endsWith("/habits")) {
        habitReads++;
        if (initial === "habits-unavailable") {
          return route.fulfill({ status: 503, json: { code: "DEPENDENCY_UNAVAILABLE" } });
        }
      }
      if (resource.endsWith("/workspace/evidence")) return route.fulfill({ json: [] });
      if (resource.endsWith("/workspace/profile")) return route.fulfill({ json: {} });
      return route.fulfill({ json: { items: [], nextCursor: null } });
    });

    await page.goto("/login");
    await page.getByRole("button", { name: "Continuar con Facebook" }).click();
    if (initial === "existing" || initial === "new") {
      await expect(page).toHaveURL(/\/hoy$/);
      expect(habitReads).toBe(1);
      await expect(page.getByRole("heading", { name: "Tu rutina tiene espacio para algo nuevo" })).toBeVisible();
      const stored = await page.evaluate(() => [...Object.values(localStorage), ...Object.values(sessionStorage)]);
      expect(stored.join(" ")).not.toMatch(/facebook-fixture|synthetic-refresh/);
      await page.reload();
      await expect(page).toHaveURL(/\/login$/);
    } else {
      await expect(page.getByRole("alert")).toContainText("No se pudo completar el acceso");
      expect(habitReads).toBe(initial === "habits-unavailable" ? 1 : 0);
    }
    expect(writes).toBe(initial === "new" || initial === "suspended" ? 1 : 0);
    expect(tokenCalls()).toBe(1);
  });
}

for (const outcome of ["cancel", "invalid-nonce"] as const) {
  test(`Facebook: ${outcome} no concede acceso ni lee datos`, async ({ page }) => {
    const tokenCalls = await broker(page, outcome);
    let reads = 0;
    await page.route(`${api}/**`, (route) => { reads++; return route.abort(); });
    await page.goto("/login");
    await page.getByRole("button", { name: "Continuar con Facebook" }).click();
    await expect(page.getByRole("alert")).toContainText(
      outcome === "cancel" ? "canceló o rechazó" : "No se pudo completar el acceso",
    );
    expect(tokenCalls()).toBe(outcome === "cancel" ? 0 : 1);
    expect(reads).toBe(0);
    expect(await page.evaluate(() => sessionStorage.getItem("qc_oidc_pkce_handshake"))).toBeNull();
  });
}

test("Hoy no cuenta un hábito completado ayer como progreso de hoy", async ({ page }) => {
  await broker(page, "ok");
  const habitId = "22222222-2222-4222-8222-222222222222";
  await page.route(`${api}/**`, (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/me")) return route.fulfill({ json: profile });
    if (url.pathname.endsWith("/workspace/evidence")) return route.fulfill({ json: [] });
    if (url.pathname.endsWith("/workspace/profile")) return route.fulfill({ json: {} });
    if (url.pathname.endsWith("/habits")) return route.fulfill({ json: { nextCursor: null, items: [{
      id: habitId, name: "Lectura de prueba", targetValue: 8, unit: "páginas",
      schedule: { weekdays: [1, 2, 3, 4, 5, 6, 7], effectiveFrom: "2026-01-01" },
      timeZone: "UTC", status: "active", version: 1, createdAt: "2026-01-01T00:00:00Z",
    }] } });
    if (url.pathname.endsWith("/check-ins")) {
      const today = Date.parse(`${url.searchParams.get("to")}T12:00:00Z`);
      const yesterday = new Date(today - 86_400_000).toISOString().slice(0, 10);
      return route.fulfill({ json: { items: [{
        habitId, businessDate: yesterday, value: 8, version: 1, progressStatus: "completed",
      }] } });
    }
    return route.fulfill({ json: {} });
  });
  await page.goto("/login");
  await page.getByRole("button", { name: "Continuar con Facebook" }).click();
  await expect(page).toHaveURL(/\/hoy$/);
  await expect(page.getByText("Lectura de prueba", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "✓ Completar hoy" })).toBeVisible();
});

test("Google comparte el broker y reutiliza el perfil en accesos posteriores", async ({ page }) => {
  const tokenCalls = await broker(page, "ok", "google");
  let writes = 0;
  let logouts = 0;
  await page.route(issuer + "/protocol/openid-connect/logout", route => {
    logouts++;
    return route.fulfill({ status: 204 });
  });
  await page.route(api + "/**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/me")) {
      if (route.request().method() === "POST") {
        writes++;
        return route.fulfill({ status: 201, json: profile });
      }
      return writes ? route.fulfill({ json: profile })
        : route.fulfill({ status: 403, json: { code: "PROFILE_NOT_ACTIVE" } });
    }
    if (path.endsWith("/workspace/evidence")) return route.fulfill({ json: [] });
    if (path.endsWith("/workspace/profile")) return route.fulfill({ json: {} });
    return route.fulfill({ json: { items: [], nextCursor: null } });
  });
  await page.goto("/login");
  await expect(page.getByLabel("Contraseña", { exact: true })).toBeVisible();
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.getByRole("button", { name: "Continuar con Google" }).click();
    await expect(page).toHaveURL(/\/hoy$/);
    await page.locator("header").getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(page).toHaveURL(/\/login$/);
  }
  expect(writes).toBe(1);
  expect(tokenCalls()).toBe(2);
  expect(logouts).toBe(2);
});
