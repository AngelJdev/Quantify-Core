export function readDraft<T>(
  key: string,
  isValid: (value: unknown) => value is T,
): T | undefined {
  const stored = sessionStorage.getItem(key);
  if (stored === null) return undefined;
  let value: unknown;
  try {
    value = JSON.parse(stored);
  } catch {
    throw new Error("El borrador guardado no es válido.");
  }
  if (!isValid(value)) throw new Error("El borrador guardado no coincide con esta pantalla.");
  return value;
}

export function writeDraft(key: string, value: unknown): void {
  sessionStorage.setItem(key, JSON.stringify(value));
}

export function clearDraft(key: string): void {
  sessionStorage.removeItem(key);
}
