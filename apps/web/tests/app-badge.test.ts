import { afterEach, expect, it, vi } from "vitest";
import { updateAppBadge } from "@/app/pwa/deviceApis";

afterEach(() => vi.unstubAllGlobals());

it("fija el contador cuando hay pendientes y lo limpia al llegar a cero", async () => {
  const setAppBadge = vi.fn().mockResolvedValue(undefined);
  const clearAppBadge = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { setAppBadge, clearAppBadge });
  await updateAppBadge(3);
  expect(setAppBadge).toHaveBeenCalledWith(3);
  await updateAppBadge(0);
  expect(clearAppBadge).toHaveBeenCalledTimes(1);
});

it("no falla en navegadores sin Badging API ni cuando el navegador la rechaza", async () => {
  vi.stubGlobal("navigator", {});
  await expect(updateAppBadge(2)).resolves.toBeUndefined();
  vi.stubGlobal("navigator", { setAppBadge: vi.fn().mockRejectedValue(new Error("denied")) });
  await expect(updateAppBadge(2)).resolves.toBeUndefined();
});
