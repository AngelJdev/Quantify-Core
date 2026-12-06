import { afterEach, expect, it, vi } from "vitest";
import { isSocialLoginEnabled, loadSession, startOidcFlow } from "@/shared/api/client";

afterEach(() => vi.unstubAllEnvs());

it("deja Facebook deshabilitado por defecto", async () => {
  vi.stubEnv("VITE_FACEBOOK_IDP_ENABLED", "");
  expect(isSocialLoginEnabled("facebook")).toBe(false);
  await expect(startOidcFlow("facebook")).rejects.toThrow("no está habilitado");
  expect(sessionStorage.getItem("qc_oidc_pkce_handshake")).toBeNull();
});

it("no restaura como sesión activa los metadatos viejos sin token", () => {
  localStorage.setItem("qc_active_user_session_v1", JSON.stringify({
    email: "fixture@example.invalid", expiresAt: Date.now() + 60_000,
  }));
  expect(loadSession()).toBeNull();
  expect(localStorage.getItem("qc_active_user_session_v1")).toBeNull();
});
