import { render, screen, fireEvent } from "@testing-library/react";
import { beforeAll, expect, it } from "vitest";
import { SessionTransition } from "@/features/identity/ui/SessionTransition";
import { Chart } from "@/features/analytics/ui/Chart";
import { setDirectTokensSession, loadSession } from "@/shared/api/client";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});

it("no anuncia entrada exitosa hasta recibir confirmación y cierra al desmontar", () => {
  const view = render(<SessionTransition google ready={false} message="Preparando tu sesión" providerMark={<span>Google</span>} />);
  const dialog = screen.getByRole("dialog");
  expect(screen.queryByText("Tu espacio está listo")).toBeNull();
  expect(dialog).toHaveClass("with-google");
  view.rerender(<SessionTransition google ready message="Preparando tu sesión" providerMark={<span>Google</span>} />);
  expect(screen.getByRole("status")).toHaveTextContent("Tu espacio está listo");
  view.unmount();
  expect(dialog).not.toHaveAttribute("open");
});

it("rechaza el token de respaldo heredado antes de guardar una sesión", () => {
  const payload = btoa(JSON.stringify({ qc_local_fallback: true }));
  expect(() => setDirectTokensSession(`e30.${payload}.fake`, undefined, undefined)).toThrow("servicio de identidad");
});

it("los metadatos de una sesión guardada no sustituyen al token en memoria", () => {
  localStorage.setItem("qc_active_user_session_v1", JSON.stringify({ email: "test@example.invalid", expiresAt: Date.now() + 3600000 }));
  expect(loadSession()).toBeNull();
  localStorage.removeItem("qc_active_user_session_v1");
});

it("la gráfica vacía no sustituye datos por fixtures y sus puntos son accesibles", () => {
  render(<Chart expanded values={[]} />);
  expect(screen.getByRole("group", {name:/Gráfica de tendencia/})).toHaveAttribute("aria-label", expect.stringContaining("0%"));
  const point = screen.getAllByRole("button", {name:/0%/})[0];
  fireEvent.focus(point);
  expect(screen.getByRole("status")).toHaveTextContent("0%");
});
