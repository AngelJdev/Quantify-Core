import { test, expect, type Page } from "@playwright/test";

// Isolated browser fixtures: never contact an identity provider or send email.
async function mockAccount(page: Page, denied = false) {
  const id = "11111111-1111-4111-8111-111111111111";
  const profile = { id, displayName: "Cuenta de prueba", email: "test@example.invalid", roles: ["user"], status: "active", timeZone: "America/Mexico_City" };
  const access_token = `e30.${Buffer.from(JSON.stringify({ sub: id, email: profile.email, exp: Date.now() / 1000 + 3600 })).toString("base64url")}.test-only`;
  await page.route("https://accounts.google.com/**", route => route.fulfill({ contentType: "application/javascript", body: "" }));
  await page.addInitScript(() => {
    Object.assign(window, { google: { accounts: { oauth2: { initTokenClient: (options: { callback: (value: object) => void }) => ({ requestAccessToken: () => options.callback({ access_token: "test-only" }) }) } } } });
  });
  await page.route("**/api/v1/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.includes("/auth/")) {
      await new Promise(resolve => setTimeout(resolve, 350));
      if (path.endsWith("/register")) return route.fulfill({ json: { ok: true, message: "Código de prueba", deliveredTo: [] } });
      return route.fulfill({ json: { access_token, profile } });
    }
    if (path.endsWith("/me")) return route.fulfill({ status: denied ? 403 : 200, json: denied ? { title: "Perfil no disponible", code: "PROFILE_NOT_ACTIVE" } : profile });
    if (path.endsWith("/habits")) return route.fulfill({ json: { items: [], nextCursor: null } });
    if (path.endsWith("/evidence")) return route.fulfill({ json: [] });
    return route.fulfill({ json: profile });
  });
}

test("login confirmado, scroll difuminado y adaptación móvil", async ({ page }, info) => {
  await mockAccount(page);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/login");
  await page.locator("#auth-login-email").fill("test@example.invalid");
  await page.locator("#auth-login-secret").fill("synthetic-test-password");
  await page.getByRole("button", { name: "Entrar a mi cuenta" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page).toHaveURL(/\/hoy$/);
  await expect(page.locator(".dashboard-kpi")).toHaveCount(6);
  await expect(page.locator(".dashboard-tabs")).toContainText("Sin metas programadas hoy");
  await page.screenshot({ path: info.outputPath("dashboard-desktop.png") });
  await page.getByRole("navigation", { name: "Navegación principal", exact: true }).getByText("IA hábitos").click();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.locator(".island-app")).toHaveClass(/is-scrolled/);
  await expect(page.locator(".header-scroll-veil")).toHaveCSS("opacity", "1");
  await page.screenshot({ path: info.outputPath("scroll-desktop.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("scroll-mobile.png") });
});

test("Google utiliza OIDC con PKCE y proveedor explícito", async ({ page }) => {
  let destination = "";
  await page.route("**/realms/quantify/protocol/openid-connect/auth?*", route => { destination = route.request().url(); return route.fulfill({contentType:"text/html",body:"<h1>Proveedor de prueba</h1>"}); });
  await page.goto("/login");
  await page.locator(".google-btn").click();
  await expect(page.getByRole("heading",{name:"Proveedor de prueba"})).toBeVisible();
  const params = new URL(destination).searchParams;
  expect(params.get("kc_idp_hint")).toBe("google");
  expect(params.get("code_challenge_method")).toBe("S256");
  expect(params.get("response_type")).toBe("code");
  expect(params.get("code_challenge")).toBeTruthy();
});

test("un perfil rechazado no entra al dashboard pese a respuesta de login", async ({ page }) => {
  await mockAccount(page, true);
  await page.goto("/login");
  await page.locator("#auth-login-email").fill("test@example.invalid");
  await page.locator("#auth-login-secret").fill("synthetic-test-password");
  await page.getByRole("button", { name: "Entrar a mi cuenta" }).click();
  await expect(page.getByText("Perfil no disponible", { exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/login$/);
});

test("registro valida contraseña y espera verificación OTP antes de entrar", async ({ page }) => {
  await mockAccount(page);
  await page.goto("/registro");
  await page.locator("#auth-reg-name").fill("Cuenta de prueba");
  await page.locator("#auth-reg-email").fill("test@example.invalid");
  await page.locator("#auth-reg-secret").fill("synthetic-test-password");
  await page.locator("#auth-reg-confirm").fill("different-password");
  await page.getByRole("button", { name: "Enviar código de verificación" }).click();
  await expect(page.getByText("Las contraseñas no coinciden.")).toBeVisible();
  await page.locator("#auth-reg-confirm").fill("synthetic-test-password");
  await page.getByRole("button", { name: "Enviar código de verificación" }).click();
  await expect(page.getByRole("button", { name: "Verificar código y entrar" })).toBeVisible();
  const digits = page.locator('.qc-otp-cell input');
  for (let i = 0; i < 6; i++) await digits.nth(i).fill(String(i + 1));
  await page.getByRole("button", { name: "Verificar código y entrar" }).click();
  await expect(page).toHaveURL(/\/hoy$/);
});

test("hover mantiene estable la gráfica sin reiniciar la animación", async ({page}) => {
  await mockAccount(page);
  await page.goto('/login');
  await page.locator('#auth-login-email').fill('test@example.invalid');
  await page.locator('#auth-login-secret').fill('synthetic-test-password');
  await page.getByRole('button',{name:'Entrar a mi cuenta'}).click();
  await expect(page).toHaveURL(/\/hoy$/);
  await page.getByRole('navigation',{name:'Navegación principal',exact:true}).getByText('Progreso').click();
  const chart=page.locator('.qc-trend-svg').first();
  await expect(chart).toBeVisible();
  await chart.evaluate(element => element.scrollIntoView({block:"center"}));
  await chart.locator('g[role="button"]').first().hover();
  const before=await chart.evaluate(e=>({y:e.getBoundingClientRect().top+scrollY,height:e.getBoundingClientRect().height}));
  for (let i=0;i<6;i++) await chart.locator('g[role="button"]').nth(i).hover();
  const after=await chart.evaluate(e=>({y:e.getBoundingClientRect().top+scrollY,height:e.getBoundingClientRect().height}));
  expect(after?.y).toBe(before?.y);expect(after?.height).toBe(before?.height);
  await page.getByRole('button',{name:'Contraer navegación'}).click();
  await expect(page.locator('.island-rail')).toHaveCSS('scrollbar-width','none');
});

test("retorno Google sincroniza una sola vez y provisiona el perfil nuevo", async ({page})=>{
  await mockAccount(page);
  const id='11111111-1111-4111-8111-111111111111';
  const token='e30.'+Buffer.from(JSON.stringify({sub:id,email:'test@example.invalid',exp:Date.now()/1000+3600})).toString('base64url')+'.fixture';
  let exchanges=0,provisions=0;
  await page.addInitScript(()=>sessionStorage.setItem('qc_oidc_pkce_handshake',JSON.stringify({mode:'google',state:'fixture-state',nonce:'fixture-nonce',verifier:'fixture-verifier',createdAt:Date.now()})));
  await page.route('**/realms/quantify/protocol/openid-connect/token',route=>{exchanges++;return route.fulfill({json:{access_token:token}})});
  await page.route('**/api/v1/me',route=>{
    if(route.request().method()==='POST')provisions++;
    if(!provisions&&route.request().method()==='GET')return route.fulfill({status:403,json:{title:'Profile missing',code:'PROFILE_NOT_ACTIVE'}});
    return route.fulfill({json:{id,timeZone:'America/Mexico_City',roles:['user'],status:'active'}});
  });
  await page.goto('/auth/callback?code=fixture-code&state=fixture-state');
  await expect(page.locator('.session-transition.with-google')).toBeVisible();
  await expect(page).toHaveURL(/\/hoy$/);
  expect(exchanges).toBe(1);expect(provisions).toBe(1);
});
