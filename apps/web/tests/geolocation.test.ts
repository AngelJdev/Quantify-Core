import { afterEach, expect, it, vi } from "vitest";
import { captureCurrentLocation } from "@/app/pwa/deviceApis";

afterEach(() => vi.unstubAllGlobals());

const fix = (over = {}) => ({ coords: { latitude: 10.123456, longitude: -20.654321, accuracy: 14.6 }, timestamp: Date.UTC(2026, 11, 11, 15, 0, 0), ...over });
const failure = (code: number) => ({ code, message: "synthetic" });
function stubGeo(...results: Array<{ ok: unknown } | { fail: number }>) {
  const getCurrentPosition = vi.fn((ok: (p: unknown) => void, fail: (e: unknown) => void, options?: unknown) => {
    void options;
    const next = results.shift()!;
    if ("ok" in next) ok(next.ok);
    else fail(failure(next.fail));
  });
  vi.stubGlobal("navigator", { geolocation: { getCurrentPosition } });
  return getCurrentPosition;
}

it("redondea coordenadas y precisión y conserva la hora real de la lectura", async () => {
  stubGeo({ ok: fix() });
  expect(await captureCurrentLocation()).toEqual({
    latitude: 10.12346, longitude: -20.65432, accuracyMeters: 15,
    capturedAt: "2026-12-11T15:00:00.000Z", label: "10.12346, -20.65432 (±15 m)",
  });
});

it("reintenta con precisión baja si falla la primera lectura", async () => {
  const get = stubGeo({ fail: 2 }, { ok: fix() });
  await captureCurrentLocation();
  expect(get).toHaveBeenCalledTimes(2);
  expect(get.mock.calls[1][2]).toMatchObject({ enableHighAccuracy: false });
});

it("no reintenta si el permiso fue denegado", async () => {
  const get = stubGeo({ fail: 1 });
  await expect(captureCurrentLocation()).rejects.toThrow(/Permiso de ubicación denegado/);
  expect(get).toHaveBeenCalledTimes(1);
});

it("distingue tiempo agotado, ubicación no disponible y falta de soporte", async () => {
  stubGeo({ fail: 2 }, { fail: 3 });
  await expect(captureCurrentLocation()).rejects.toThrow(/Tiempo de espera agotado/);
  stubGeo({ fail: 3 }, { fail: 2 });
  await expect(captureCurrentLocation()).rejects.toThrow(/no pudo determinar tu ubicación/);
  vi.stubGlobal("navigator", {});
  await expect(captureCurrentLocation()).rejects.toThrow(/no disponible en este navegador/);
});
