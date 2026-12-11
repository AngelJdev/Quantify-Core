import { expect, it } from "vitest";
import { resolveConnectionConfig } from "@/shared/api/config";
const values = { base: "https://api.example.test/api/v1/", issuer: "https://identity.example.test/realms/quantify", clientId: "quantify-web" };
it("supports a public HTTPS deployment and a callback on that origin", () => {
  expect(resolveConnectionConfig(values, "https://quantify.example.test")).toMatchObject({
    base: "https://api.example.test/api/v1", callback: "https://quantify.example.test/auth/callback",
  });
});
it.each([
  { base: "http://api.example.test/api/v1" },
  { issuer: "https://user:password@identity.example.test/realm" },
  { issuer: "https://identity.example.test/realm?token=synthetic" },
  { base: "https://api.example.test/api/v1#fragment" },
  { clientId: "invalid client" },
])("rejects insecure or credential-bearing endpoint settings", (override) => {
  expect(() => resolveConnectionConfig({ ...values, ...override }, "https://quantify.example.test")).toThrow(/HTTPS/);
});
it("retains the exact documented loopback topology", () => {
  expect(resolveConnectionConfig({ base: "http://localhost:3000/api/v1", issuer: "http://localhost:8180/realms/quantify", clientId: "quantify-web" }, "http://localhost:5173")?.callback).toBe("http://localhost:5173/auth/callback");
  expect(() => resolveConnectionConfig(values, "http://public.example.test")).toThrow(/HTTPS/);
});
