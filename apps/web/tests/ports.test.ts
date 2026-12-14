import { afterEach, expect, it, vi } from "vitest";
import { createPorts } from "@/shared/api/ports";

afterEach(() => vi.unstubAllGlobals());

it("envía If-Match e informa explícitamente VERSION_CONFLICT para la edición obsoleta", async () => {
  const request = vi.fn().mockResolvedValue(
    new Response(JSON.stringify({
      type: "about:blank",
      title: "Version conflict",
      status: 409,
      code: "VERSION_CONFLICT",
      requestId: "request-1",
    }), {
      status: 409,
      headers: { "Content-Type": "application/problem+json" },
    }),
  );
  vi.stubGlobal("fetch", request);
  const identity = {
    accessToken: vi.fn().mockResolvedValue("memory-token"),
    expire: vi.fn(),
    generation: vi.fn().mockReturnValue(0),
  };
  const api = createPorts("https://api.example.test/api/v1", identity);

  await expect(api.patchHabit(
    "habit-id",
    7,
    { name: "Updated" },
    "stable-retry-key",
  )).rejects.toMatchObject({
    status: 409,
    code: "VERSION_CONFLICT",
  });

  expect(request).toHaveBeenCalledWith(
    "https://api.example.test/api/v1/habits/habit-id",
    expect.objectContaining({
      method: "PATCH",
      headers: expect.objectContaining({
        "If-Match": '"7"',
        "Idempotency-Key": "stable-retry-key",
      }),
    }),
  );
});
