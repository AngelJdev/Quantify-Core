export type ShareOutcome = "shared" | "downloaded" | "cancelled";

/** Descarga un Blob como archivo (alternativa cuando el navegador no puede compartir archivos). */
export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function canShareFiles(file: File): boolean {
  return typeof navigator.share === "function" && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
}

/** Menú nativo de compartir con el archivo; si no existe, descarga. Cerrar el menú no es un error. */
export async function shareImage(blob: Blob, name: string, text: string): Promise<ShareOutcome> {
  const file = new File([blob], name, { type: "image/png" });
  if (canShareFiles(file)) {
    try {
      await navigator.share({ files: [file], text, title: "Quantify" });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
      throw error;
    }
  }
  downloadBlob(blob, name);
  return "downloaded";
}
