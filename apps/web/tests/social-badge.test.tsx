import { render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { beforeAll, afterEach, describe, expect, it, vi } from "vitest";
import { routes } from "@/app/router";
import { DemoProvider } from "@/app/DemoProvider";
import { ThemeProvider } from "@/app/ThemeProvider";
import { PwaProvider } from "@/app/pwa/PwaProvider";

// Datos controlados: el contador de pendientes sociales solo lo alimenta la API conectada, no la demo.
const pending = vi.hoisted(() => ({ count: 0 }));
vi.mock("@/app/DemoProvider", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/app/DemoProvider")>();
  return { ...actual, useDemo: () => ({ ...actual.useDemo(), socialPendingCount: pending.count }) };
});
vi.mock("virtual:pwa-register/react", () => ({
  useRegisterSW: () => ({
    offlineReady: [false, () => {}],
    needRefresh: [false, () => {}],
    updateServiceWorker: async () => {},
  }),
}));

beforeAll(() => {
  HTMLDialogElement.prototype.close = vi.fn();
  HTMLDialogElement.prototype.showModal = vi.fn();
  window.matchMedia = vi.fn().mockReturnValue({ matches: false });
  window.scrollTo = vi.fn();
});
afterEach(() => sessionStorage.removeItem("qc_demo_mode"));

function open() {
  sessionStorage.setItem("qc_demo_mode", "explicit");
  render(
    <ThemeProvider>
      <DemoProvider>
        <PwaProvider>
          <RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/hoy"] })} />
        </PwaProvider>
      </DemoProvider>
    </ThemeProvider>,
  );
}

describe("Insignia de pendientes sociales", () => {
  it("aparece en la barra móvil sobre Social con el total", async () => {
    pending.count = 3;
    open();
    const nav = await screen.findByRole("navigation", { name: "Navegación móvil" });
    const social = within(nav).getByRole("link", { name: /Social/ });
    expect(within(social).getByLabelText("3 pendientes")).toHaveTextContent("3");
  });

  it("no se muestra sin pendientes", async () => {
    pending.count = 0;
    open();
    const nav = await screen.findByRole("navigation", { name: "Navegación móvil" });
    expect(within(nav).queryByLabelText(/pendientes/)).toBeNull();
  });
});
