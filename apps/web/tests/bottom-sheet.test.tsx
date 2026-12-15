import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { BottomSheet } from "@/shared/ui/BottomSheet";

// jsdom no implementa <dialog> modal: se simula lo mínimo que el componente usa.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  });
  Element.prototype.setPointerCapture = vi.fn();
});
afterEach(() => vi.clearAllMocks());

function Host({ dismissible = true, onClose = () => {} }: { dismissible?: boolean; onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Abrir</button>
      <BottomSheet
        open={open}
        onClose={() => {
          onClose();
          setOpen(false);
        }}
        title="Acciones"
        description="Elige qué hacer"
        closeLabel="Cerrar acciones"
        dismissible={dismissible}
        footer={<button>Guardar</button>}
      >
        <p>Contenido</p>
      </BottomSheet>
    </>
  );
}

describe("BottomSheet", () => {
  it("no renderiza nada mientras está cerrada", () => {
    render(<Host />);
    expect(screen.queryByText("Contenido")).not.toBeInTheDocument();
  });

  it("abre como diálogo modal etiquetado y mueve el foco al título", async () => {
    render(<Host />);
    fireEvent.click(screen.getByText("Abrir"));
    const dialog = await screen.findByRole("dialog", { name: "Acciones" });
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(1);
    expect(dialog).toHaveAccessibleDescription("Elige qué hacer");
    expect(screen.getByRole("heading", { name: "Acciones" })).toHaveFocus();
    expect(screen.getByText("Guardar")).toBeInTheDocument();
  });

  it("se cierra con el botón, con Escape y al pulsar fuera, y no al pulsar dentro", async () => {
    const onClose = vi.fn();
    render(<Host onClose={onClose} />);
    const open = async () => {
      fireEvent.click(screen.getByText("Abrir"));
      return screen.findByRole("dialog", { name: "Acciones" });
    };

    let dialog = await open();
    fireEvent.click(screen.getByRole("button", { name: "Cerrar acciones" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    dialog = await open();
    expect(fireEvent(dialog, new Event("cancel", { cancelable: true }))).toBe(false); // Escape: no se cierra de golpe
    expect(onClose).toHaveBeenCalledTimes(2);
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    dialog = await open();
    fireEvent.click(screen.getByText("Contenido"));
    expect(onClose).toHaveBeenCalledTimes(2);
    fireEvent.pointerDown(dialog);
    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(3);
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(HTMLDialogElement.prototype.close).toHaveBeenCalled();
  });

  it("ignora un clic final en el fondo si el gesto empezó dentro del panel", async () => {
    const onClose = vi.fn();
    render(<Host onClose={onClose} />);
    fireEvent.click(screen.getByText("Abrir"));
    const dialog = await screen.findByRole("dialog");
    fireEvent.pointerDown(screen.getByText("Contenido"));
    fireEvent.click(dialog);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("con dismissible=false solo cierra con el botón explícito", async () => {
    const onClose = vi.fn();
    render(<Host dismissible={false} onClose={onClose} />);
    fireEvent.click(screen.getByText("Abrir"));
    const dialog = await screen.findByRole("dialog");
    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    fireEvent.pointerDown(dialog);
    fireEvent.click(dialog);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cerrar acciones" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("cierra al arrastrar la cabecera más allá del umbral y no al soltarla antes", async () => {
    const onClose = vi.fn();
    render(<Host onClose={onClose} />);
    fireEvent.click(screen.getByText("Abrir"));
    await screen.findByRole("dialog");
    const top = document.querySelector(".qc-sheet__top")!;

    fireEvent.pointerDown(top, { clientY: 100, pointerId: 1, pointerType: "touch" });
    fireEvent.pointerMove(top, { clientY: 110, pointerId: 1 });
    fireEvent.pointerUp(top, { clientY: 110, pointerId: 1 });
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.pointerDown(top, { clientY: 100, pointerId: 1, pointerType: "touch" });
    fireEvent.pointerMove(top, { clientY: 260, pointerId: 1 });
    fireEvent.pointerUp(top, { clientY: 260, pointerId: 1 });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
