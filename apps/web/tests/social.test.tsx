import { fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { DemoProvider } from "@/app/DemoProvider";
import { PwaProvider } from "@/app/pwa/PwaProvider";
import { ThemeProvider } from "@/app/ThemeProvider";
import { routes } from "@/app/router";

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

afterEach(() => {
  sessionStorage.removeItem("qc_demo_mode");
});

function openDemoAt(path: string) {
  sessionStorage.setItem("qc_demo_mode", "explicit");
  return render(
    <ThemeProvider>
      <DemoProvider>
        <PwaProvider>
          <RouterProvider
            router={createMemoryRouter(routes, { initialEntries: [path] })}
          />
        </PwaProvider>
      </DemoProvider>
    </ThemeProvider>,
  );
}

describe("Red social de amigos, retos y personalización", () => {
  it("mantiene 4 destinos principales e incluye Social (/amigos) en el espacio secundario y en la barra móvil", async () => {
    openDemoAt("/amigos");
    expect(
      await screen.findByRole("heading", { name: "Amigos y retos" }),
    ).toBeInTheDocument();

    const primaryNav = screen.getByRole("navigation", {
      name: "Navegación principal",
    });
    expect(within(primaryNav).getAllByRole("link")).toHaveLength(4);
    // La etiqueta de navegación es «Social»; la ruta /amigos no cambia.
    const secondaryNav = screen.getByRole("navigation", { name: "Accesos rápidos" });
    expect(within(secondaryNav).getByRole("link", { name: /Social/i })).toHaveAttribute("href", "/amigos");
    const mobileNav = screen.getByRole("navigation", { name: "Navegación móvil" });
    expect(within(mobileNav).getByRole("link", { name: /Social/i })).toHaveAttribute("href", "/amigos");
  });

  it("permite publicar en muro, reaccionar, comentar, aceptar amigos y competir en retos en demo", async () => {
    openDemoAt("/amigos");
    expect(
      await screen.findByText(/Código: QC-DEMO01/i),
    ).toBeInTheDocument();

    // Publicar actualización en muro social
    fireEvent.change(
      screen.getByPlaceholderText(/Completé 7 días seguidos/i),
      { target: { value: "Día completo de lectura y caminata" } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Publicar en muro" }),
    );
    expect(
      await screen.findByText("Día completo de lectura y caminata"),
    ).toBeInTheDocument();

    // Reaccionar con aplauso
    const clapBtn = screen.getAllByRole("button", { name: /👏/ })[0];
    fireEvent.click(clapBtn);

    // Comentar publicación
    const commentInputs = screen.getAllByPlaceholderText(
      /Escribe un comentario corto/i,
    );
    fireEvent.change(commentInputs[0], {
      target: { value: "¡Gran ritmo hoy!" },
    });
    fireEvent.submit(commentInputs[0].closest("form")!);
    expect(await screen.findByText("¡Gran ritmo hoy!")).toBeInTheDocument();

    // Cambiar a pestaña Amigos y aceptar solicitud pendiente
    fireEvent.click(screen.getByRole("button", { name: /^Amigos \(2\)/ }));
    expect(await screen.findByText("Lucía Vega")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Aceptar" }));
    expect(
      await screen.findByText("Solicitud aceptada en demostración."),
    ).toBeInTheDocument();

    // Abrir perfil modal de Sofía Ramírez
    fireEvent.click(screen.getAllByRole("button", { name: "Ver perfil" })[0]);
    const dialog = await screen.findByRole("dialog", {
      name: /Perfil de Sofía Ramírez/i,
    });
    expect(within(dialog).getByText("Hábitos compartidos")).toBeInTheDocument();
    expect(within(dialog).getByText("Publicaciones en el muro")).toBeInTheDocument();
    expect(within(dialog).getByText(/Logros y medallas/i)).toBeInTheDocument();
    expect(within(dialog).getAllByText("Lectura enfocada").length).toBeGreaterThanOrEqual(2);
    fireEvent.click(within(dialog).getByRole("button", { name: "Cerrar" }));

    // Cambiar a Ranking y retos y crear un reto nuevo
    fireEvent.click(screen.getByRole("button", { name: /Ranking y retos/ }));
    expect(
      await screen.findByText("Ranking semanal entre amigos"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Semana de lectura constante"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Crear nuevo reto" }));
    fireEvent.change(screen.getByPlaceholderText(/14 días de lectura/i), {
      target: { value: "Reto de hidratación" },
    });
    fireEvent.change(screen.getByPlaceholderText(/Leer libros/i), {
      target: { value: "Tomar agua" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Lanzar reto" }));
    expect(await screen.findByText("Reto de hidratación")).toBeInTheDocument();
  });

  it("mantiene privacidad por defecto al crear hábito y permite optar por compartir con amigos", async () => {
    openDemoAt("/nuevo");
    const checkbox = (await screen.findByLabelText(
      /Compartir avance con amigos/i,
    )) as HTMLInputElement;
    expect(checkbox.checked).toBe(false);
    fireEvent.click(checkbox);
    expect(checkbox.checked).toBe(true);
  });

  it("permite seleccionar estilo de banner social en Perfil", async () => {
    openDemoAt("/ajustes?seccion=Perfil");
    expect(
      await screen.findByText("Banner, medallas y tarjeta social"),
    ).toBeInTheDocument();
    const bannerBtn = screen.getByRole("button", { name: "Cumbre Esmeralda" });
    fireEvent.click(bannerBtn);
    expect(bannerBtn.className).toContain("active");
  });

  it("permite compartir publicaciones del muro en Facebook al publicar y desde cada tarjeta", async () => {
    const openSpy = vi.spyOn(window, "open").mockReturnValue({} as Window);
    try {
      openDemoAt("/amigos");
      expect(
        await screen.findByText(/Código: QC-DEMO01/i),
      ).toBeInTheDocument();

      // Compartir una publicación existente en Facebook
      const cardShareButtons = screen.getAllByRole("button", {
        name: "Compartir en Facebook",
      });
      fireEvent.click(cardShareButtons[0]);
      expect(openSpy).toHaveBeenCalledTimes(1);
      expect(openSpy.mock.calls[0][0]).toContain(
        "https://www.facebook.com/sharer/sharer.php?",
      );

      // Publicar marcando "También compartir en Facebook"
      fireEvent.click(screen.getByLabelText("También compartir en Facebook"));
      fireEvent.change(
        screen.getByPlaceholderText(/Completé 7 días seguidos/i),
        { target: { value: "Semana perfecta compartida" } },
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Publicar en muro" }),
      );
      expect(
        await screen.findByText("Semana perfecta compartida"),
      ).toBeInTheDocument();
      expect(openSpy).toHaveBeenCalledTimes(2);
      expect(openSpy.mock.calls[1][0]).toContain(
        "https://www.facebook.com/sharer/sharer.php?",
      );
      expect(openSpy.mock.calls[1][0]).toContain("Semana+perfecta+compartida");
    } finally {
      openSpy.mockRestore();
    }
  });
});
