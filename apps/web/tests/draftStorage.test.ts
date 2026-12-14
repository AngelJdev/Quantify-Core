import { beforeEach, expect, it } from "vitest";
import { clearDraft, readDraft, writeDraft } from "@/shared/api/draftStorage";

type Draft = { name: string; value: number };
const isDraft = (value: unknown): value is Draft =>
  !!value &&
  typeof value === "object" &&
  typeof (value as Record<string, unknown>).name === "string" &&
  typeof (value as Record<string, unknown>).value === "number";

beforeEach(() => sessionStorage.clear());

it("recupera un borrador de la misma pestaña y lo elimina al confirmarlo", () => {
  const draft: Draft = { name: "Lectura", value: 25 };
  writeDraft("qc:habit-draft:user-1", draft);
  expect(readDraft("qc:habit-draft:user-1", isDraft)).toEqual(draft);

  clearDraft("qc:habit-draft:user-1");
  expect(readDraft("qc:habit-draft:user-1", isDraft)).toBeUndefined();
});

it("no acepta un borrador serializado con forma incompatible", () => {
  sessionStorage.setItem("qc:checkin-draft:user-1", JSON.stringify({ value: "invalid" }));
  expect(() => readDraft("qc:checkin-draft:user-1", isDraft)).toThrow(
    "El borrador guardado no coincide con esta pantalla.",
  );
});
