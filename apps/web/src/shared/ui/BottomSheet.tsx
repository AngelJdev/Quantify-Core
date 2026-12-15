import {
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { Icon } from "./Icon";
import "./bottom-sheet.css";

export type BottomSheetProps = {
  open: boolean;
  /** Se llama al pedir el cierre (botón, Escape, fuera del contenido o gesto). El padre controla `open`. */
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  /** Zona fija bajo el contenido desplazable, p. ej. acciones de un formulario. */
  footer?: ReactNode;
  closeLabel?: string;
  /** Permite cerrar con el gesto de arrastre, Escape y pulsación fuera. Por defecto true. */
  dismissible?: boolean;
  className?: string;
};

const DRAG_CLOSE_DISTANCE = 96;
const DRAG_CLOSE_VELOCITY = 0.6; // px/ms

/** Hoja inferior modal sobre <dialog> nativo: trampa de foco, `inert` del fondo y restauración del foco gratis. */
export function BottomSheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  closeLabel = "Cerrar",
  dismissible = true,
  className = "",
}: BottomSheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const [mounted, setMounted] = useState(open);
  const [state, setState] = useState<"closed" | "open" | "closing">("closed");
  const [keyboard, setKeyboard] = useState(false);
  const pressedOnBackdrop = useRef(false);
  const drag = useRef<{ startY: number; startTime: number; y: number } | null>(null);

  // Montaje y animación de entrada.
  useEffect(() => {
    if (open) setMounted(true);
  }, [open]);
  useEffect(() => {
    const el = dialog.current;
    if (!open || !mounted || !el) return;
    if (!el.open) el.showModal?.();
    el.scrollTop = 0; // por si el navegador desplazó el contenedor al enfocar
    heading.current?.focus({ preventScroll: true });
    const frame = requestAnimationFrame(() => setState("open"));
    return () => cancelAnimationFrame(frame);
  }, [open, mounted]);

  // Salida animada: la duración real sale del CSS, así `prefers-reduced-motion` y la preferencia de la app la anulan.
  useEffect(() => {
    if (open || !mounted) return;
    setState("closing");
    const duration = panel.current ? parseFloat(getComputedStyle(panel.current).transitionDuration) || 0 : 0;
    const timer = window.setTimeout(() => {
      dialog.current?.close();
      setMounted(false);
      setState("closed");
    }, duration * 1000 + 30);
    return () => window.clearTimeout(timer);
  }, [open, mounted]);

  // El teclado virtual no redimensiona el viewport de diseño en iOS ni (por defecto) en Android: se lee el visual.
  useEffect(() => {
    const viewport = window.visualViewport;
    const el = dialog.current;
    if (!mounted || !viewport || !el) return;
    const update = () => {
      const inset = Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop));
      el.style.setProperty("--qc-keyboard-inset", `${inset}px`);
      setKeyboard(inset > 80);
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, [mounted]);

  if (!mounted) return null;

  const requestClose = () => {
    if (dismissible) onClose();
  };

  function startDrag(event: ReactPointerEvent<HTMLDivElement>) {
    if (!dismissible || (event.pointerType === "mouse" && event.button !== 0)) return;
    if ((event.target as HTMLElement).closest("button")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { startY: event.clientY, startTime: event.timeStamp, y: 0 };
    panel.current?.setAttribute("data-dragging", "true");
  }
  function moveDrag(event: ReactPointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current) return;
    current.y = Math.max(0, event.clientY - current.startY);
    panel.current?.style.setProperty("--qc-sheet-drag", `${current.y}px`);
  }
  function endDrag(event: ReactPointerEvent<HTMLDivElement>) {
    const current = drag.current;
    drag.current = null;
    panel.current?.removeAttribute("data-dragging");
    if (!current) return;
    const velocity = current.y / Math.max(1, event.timeStamp - current.startTime);
    panel.current?.style.setProperty("--qc-sheet-drag", "0px");
    if (current.y > DRAG_CLOSE_DISTANCE || (current.y > 24 && velocity > DRAG_CLOSE_VELOCITY)) requestClose();
  }

  return (
    <dialog
      ref={dialog}
      className="qc-sheet"
      data-state={state}
      data-keyboard={keyboard || undefined}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
      onPointerDown={(event) => {
        pressedOnBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        // Un arrastre que empieza dentro y termina fuera genera un click en el <dialog>: solo cuenta si empezó fuera.
        if (event.target === event.currentTarget && pressedOnBackdrop.current) requestClose();
      }}
    >
      <div ref={panel} className={`qc-sheet__panel ${className}`.trim()}>
        <div
          className="qc-sheet__top"
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <span className="qc-sheet__grabber" aria-hidden="true" />
          <div className="qc-sheet__heading">
            <h2 id={titleId} ref={heading} tabIndex={-1}>
              {title}
            </h2>
            <button type="button" className="icon-button qc-sheet__close" onClick={onClose} aria-label={closeLabel}>
              <Icon name="cancelar" />
            </button>
          </div>
          {description ? (
            <p id={descriptionId} className="qc-sheet__description">
              {description}
            </p>
          ) : null}
        </div>
        <div className="qc-sheet__body">{children}</div>
        {footer ? <div className="qc-sheet__footer">{footer}</div> : null}
      </div>
    </dialog>
  );
}
