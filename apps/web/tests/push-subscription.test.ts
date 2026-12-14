import { afterEach, expect, it, vi } from "vitest";
import { cancelPushSubscription, getPushSubscriptionJson } from "@/app/pwa/deviceApis";

afterEach(() => vi.unstubAllGlobals());

function stubPush(sub: unknown) {
  const registration = { pushManager: { getSubscription: vi.fn().mockResolvedValue(sub) } };
  vi.stubGlobal("navigator", { serviceWorker: { getRegistration: vi.fn().mockResolvedValue(registration) } });
}

it("entrega la suscripción como JSON o null si no existe", async () => {
  stubPush({ toJSON: () => ({ endpoint: "https://push.example/abc", keys: { p256dh: "p", auth: "a" } }) });
  expect(JSON.parse((await getPushSubscriptionJson())!).endpoint).toBe("https://push.example/abc");
  stubPush(null);
  expect(await getPushSubscriptionJson()).toBeNull();
});

it("cancela la suscripción del navegador", async () => {
  const unsubscribe = vi.fn().mockResolvedValue(true);
  stubPush({ unsubscribe });
  await cancelPushSubscription();
  expect(unsubscribe).toHaveBeenCalledTimes(1);
});

it("informa si el navegador no puede cancelar", async () => {
  stubPush({ unsubscribe: vi.fn().mockRejectedValue(new Error("x")) });
  await expect(cancelPushSubscription()).rejects.toThrow(/No se pudo cancelar/);
});
