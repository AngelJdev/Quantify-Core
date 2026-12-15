// Singular de las unidades que el editor ofrece; el resto (min, km…) es invariable o ya viene en singular.
const SINGULAR: Record<string, string> = {
  vasos: "vaso",
  pasos: "paso",
  veces: "vez",
  páginas: "página",
  horas: "hora",
};

/** "1 vaso", "2 vasos", "1,000 pasos". Solo 1 exacto usa singular. */
export function formatQuantity(value: number, unit: string): string {
  return `${value.toLocaleString("es-MX")} ${unitLabel(value, unit)}`;
}

export function unitLabel(value: number, unit: string): string {
  return Math.abs(value) === 1 ? (SINGULAR[unit] ?? unit) : unit;
}
