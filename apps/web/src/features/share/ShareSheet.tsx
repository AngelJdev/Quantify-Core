import { useEffect, useRef, useState } from "react";
import { BottomSheet } from "@/shared/ui/BottomSheet";
import { useTheme } from "@/app/ThemeProvider";
import { CARD_TITLES, FORMATS, fileName, shareText, type ShareCardData, type ShareFormat, type ShareStyle } from "./cardModel";
import { canvasToBlob, renderCard } from "./renderCard";
import { downloadBlob, shareImage } from "./shareFile";
import "./share.css";

type Status = { kind: "idle" | "busy" | "ok" | "error"; message: string };

/** Hoja para previsualizar, elegir formato y estilo, y compartir o descargar una tarjeta. Todo se genera en el dispositivo. */
export function ShareSheet({ card, open, onClose }: { card: ShareCardData | null; open: boolean; onClose: () => void }) {
  const { dark } = useTheme();
  const [format, setFormat] = useState<ShareFormat>("story");
  const [style, setStyle] = useState<ShareStyle>(dark ? "dark" : "light");
  const [percentOnly, setPercentOnly] = useState(false);
  const [status, setStatus] = useState<Status>({ kind: "idle", message: "" });
  // El contenido de la hoja se monta un fotograma después de abrirla: el canvas vive en estado y se acopla con un ref.
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  canvasRef.current = canvas;
  const busy = status.kind === "busy";
  const hasPercentOption = card?.kind === "week" || card?.kind === "month";

  useEffect(() => {
    if (!open || !card) return;
    let stale = false;
    setStatus({ kind: "busy", message: "Generando imagen…" });
    renderCard(card, { format, style, percentOnly })
      .then((next) => {
        if (stale) return;
        next.className = "qc-share-canvas";
        next.setAttribute("role", "img");
        next.setAttribute("aria-label", `Vista previa de la tarjeta: ${CARD_TITLES[card.kind]}`);
        setCanvas(next);
        setStatus({ kind: "idle", message: "" });
      })
      .catch((error: unknown) => {
        if (!stale) setStatus({ kind: "error", message: error instanceof Error ? error.message : "No se pudo generar la imagen." });
      });
    return () => {
      stale = true;
    };
  }, [open, card, format, style, percentOnly]);

  async function run(action: "share" | "download") {
    if (busy || !card || !canvasRef.current) return;
    setStatus({ kind: "busy", message: action === "share" ? "Preparando para compartir…" : "Preparando descarga…" });
    try {
      const blob = await canvasToBlob(canvasRef.current);
      const name = fileName(card, format);
      if (action === "download") {
        downloadBlob(blob, name);
        setStatus({ kind: "ok", message: "Imagen descargada." });
        return;
      }
      const outcome = await shareImage(blob, name, shareText(card));
      setStatus({
        kind: outcome === "cancelled" ? "idle" : "ok",
        message:
          outcome === "shared"
            ? "Listo: elegiste dónde compartirla."
            : outcome === "downloaded"
              ? "Tu navegador no comparte archivos: se descargó la imagen para que la publiques donde quieras."
              : "Cancelaste el menú de compartir. No se envió nada.",
      });
    } catch (error) {
      setStatus({ kind: "error", message: error instanceof Error ? error.message : "No se pudo compartir la imagen." });
    }
  }

  async function copy() {
    if (!card) return;
    try {
      await navigator.clipboard.writeText(shareText(card));
      setStatus({ kind: "ok", message: "Texto copiado." });
    } catch {
      setStatus({ kind: "error", message: "No se pudo copiar el texto en este navegador." });
    }
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Compartir tarjeta"
      description={card ? CARD_TITLES[card.kind] : undefined}
      className="qc-share-sheet"
      footer={
        <div className="qc-share-actions">
          <button type="button" className="button primary" disabled={busy} onClick={() => void run("share")}>
            Compartir
          </button>
          <button type="button" className="button secondary" disabled={busy} onClick={() => void run("download")}>
            Descargar imagen
          </button>
          <button type="button" className="button secondary" onClick={() => void copy()}>
            Copiar texto
          </button>
        </div>
      }
    >
      <div className="qc-share-preview" ref={(el) => { if (el && canvas && el.firstChild !== canvas) el.replaceChildren(canvas); }} aria-busy={busy} />
      <p className={`qc-share-status ${status.kind}`} role={status.kind === "error" ? "alert" : "status"}>
        {status.message}
      </p>
      <div className="qc-share-options">
        <div role="group" aria-label="Formato">
          {(Object.keys(FORMATS) as ShareFormat[]).map((f) => (
            <button key={f} type="button" className={format === f ? "selected" : ""} aria-pressed={format === f} onClick={() => setFormat(f)}>
              {FORMATS[f].label} · {FORMATS[f].ratio}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Estilo visual">
          {(["dark", "light"] as ShareStyle[]).map((s) => (
            <button key={s} type="button" className={style === s ? "selected" : ""} aria-pressed={style === s} onClick={() => setStyle(s)}>
              {s === "dark" ? "Oscuro" : "Claro"}
            </button>
          ))}
        </div>
        {hasPercentOption && (
          <label className="qc-share-check">
            <input type="checkbox" checked={percentOnly} onChange={(e) => setPercentOnly(e.target.checked)} />
            Mostrar solo porcentajes
          </label>
        )}
      </div>
      <p className="caption">
        La tarjeta es anónima: no incluye tu nombre, correo ni foto. Se genera en tu dispositivo y no se publica en ningún lugar hasta que tú la compartas.
      </p>
    </BottomSheet>
  );
}
