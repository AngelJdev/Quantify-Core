import { fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { beforeAll, afterEach, describe, expect, it, vi } from "vitest";
import { routes } from "@/app/router";
import { DemoProvider } from "@/app/DemoProvider";
import { ThemeProvider } from "@/app/ThemeProvider";
import { PwaProvider } from "@/app/pwa/PwaProvider";
import { session } from "@/features/identity/data/session";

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

function open(path: string) {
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

describe("Recorridos de identidad y PWA", () => {
  it("permite entrar explícitamente a la demo sin crear una identidad", async () => {
    open("/demo");
    expect(await screen.findByRole("heading", { name: "Tu rutina, a tu ritmo" })).toBeInTheDocument();
    expect(screen.getByLabelText("Modo demostración")).toHaveTextContent("Datos de ejemplo");
    expect(session.identity()).toBeNull();
  });
  it("explica la instalacion PWA y no ofrece un APK de marcador", async () => {
    open("/instalar");
    expect(await screen.findByRole("heading", { name: "Tu espacio, a un toque." })).toBeInTheDocument();
    expect(screen.getByText(/No se distribuye un APK/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Descargar APK/ })).toBeNull();
    expect(screen.getByText(/PWA · shell público offline/)).toBeInTheDocument();
  });

  it("redirige vistas personales a Keycloak sin hidratar una sesion almacenada", async () => {
    open("/hoy");
    expect(await screen.findByRole("heading", { name: "Accede a tu espacio" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Iniciar sesión con Keycloak" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: /correo/i })).toBeNull();
    expect(localStorage.getItem("qc_active_user_session_v1")).toBeNull();
  });

  it("navega desde bienvenida hacia el acceso OIDC", async () => {
    open("/");
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent(
      "Lo que haces.También cuenta.",
    );
    fireEvent.click(screen.getAllByRole("link", { name: /^Iniciar sesión$/ })[0]);
    expect(await screen.findByRole("button", { name: "Iniciar sesión con Keycloak" })).toBeInTheDocument();
  });

  it("registro y recuperacion solo redirigen a Keycloak, sin formularios paralelos", async () => {
    const register = vi.spyOn(session, "register").mockResolvedValue();
    const view = open("/registro");
    expect(await screen.findByRole("heading", { name: "Accede a tu espacio" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Nombre completo")).toBeNull();
    expect(view.container.querySelector("input[type=password]")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Crear cuenta en Keycloak" }));
    expect(register).toHaveBeenCalledOnce();
    view.unmount();
    open("/recuperar");
    expect(await screen.findByRole("button", { name: "Recuperar acceso con Keycloak" })).toBeInTheDocument();
  });

  it("callback no procesa parametros OIDC de una solicitud ajena", async () => {
    const view = open("/auth/callback?code=no-procesar&state=desconocido");
    expect(await screen.findByRole("heading", { name: "Hábitos de tu cuenta" })).toBeInTheDocument();
    expect(await screen.findByText(/Falta configurar/)).toBeInTheDocument();
    expect(view.container.querySelector("input[type=password]")).toBeNull();
    expect(screen.queryByText("no-procesar")).toBeNull();
  });

  it("mantiene mensajes de sesion vencida y protege el acceso a detalles personales", async () => {
    const view = open("/sesion/vencida");
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("Tu sesión terminó");
    view.unmount();
    open("/detalle/desconocido");
    expect(await screen.findByRole("heading", { name: "Accede a tu espacio" })).toBeInTheDocument();
  });
});
