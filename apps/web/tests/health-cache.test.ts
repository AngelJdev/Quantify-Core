import { afterEach, expect, it, vi } from "vitest";
import { HEALTH_CACHE_HEADER, isPublicHealthRequest, tagCachedHealth } from "@/app/pwa/healthCache";
import { checkApiHealth } from "@/shared/api/health";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

const origins = ["https://app.example", "https://api.example"];
const get = (headers: Record<string, string> = {}) => new Request("https://x.example/", { headers });

it.each([
  ["https://app.example/api/v1/health/ready", true],
  ["https://api.example/api/v1/health/live", true],
  ["https://other.example/api/v1/health/ready", false],
  ["https://api.example/api/v1/me", false],
  ["https://api.example/api/v1/habits", false],
  ["https://api.example/api/v1/health/ready/extra", false],
])("Network First solo cubre health público: %s", (href, expected) => {
  expect(isPublicHealthRequest(get(), new URL(href), origins)).toBe(expected);
});

it("nunca cubre solicitudes con Authorization ni métodos distintos de GET", () => {
  const url = new URL("https://api.example/api/v1/health/ready");
  expect(isPublicHealthRequest(get({ Authorization: "Bearer synthetic" }), url, origins)).toBe(false);
  expect(isPublicHealthRequest({ method: "POST", headers: new Headers() }, url, origins)).toBe(false);
});

it("marca la copia de caché sin alterar estado ni cuerpo", async () => {
  const tagged = tagCachedHealth(new Response('{"status":"ok"}', { status: 200, headers: { "content-type": "application/json" } }));
  expect(tagged.headers.get(HEALTH_CACHE_HEADER)).toBe("hit");
  expect(tagged.status).toBe(200);
  expect(await tagged.json()).toEqual({ status: "ok" });
});

it("una respuesta servida desde caché no se interpreta como backend disponible", async () => {
  vi.stubEnv("VITE_API_BASE_URL", "/api/v1");
  vi.stubEnv("VITE_API_HEALTH_PATH", "health/ready");
  const fromNetwork = new Response('{"status":"ok"}');
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(fromNetwork).mockResolvedValueOnce(tagCachedHealth(new Response('{"status":"ok"}'))));
  expect(await checkApiHealth()).toEqual({ state: "available" });
  expect(await checkApiHealth()).toEqual({ state: "unavailable", reason: "network" });
});
