import { hasPendingOidcHandshake } from "@/shared/api/client";
import { lazy, Suspense, useState, type ReactNode } from "react";
import {
  createBrowserRouter,
  RouterProvider,
  Link,
  useSearchParams,
} from "react-router-dom";
import { MainLayout } from "./layout/MainLayout";
import {
  WelcomePage,
  AuthPage,
  SessionPage,
  RecoveryPage,
} from "@/features/identity/ui/IdentityPages";
import { StatePanel } from "@/shared/ui/StatePanel";

const AboutPage = lazy(() =>
  import("@/features/identity/ui/IdentityPages").then((m) => ({
    default: m.AboutPage,
  })),
);
const DashboardPage = lazy(() =>
  import("@/features/dashboard/ui/DashboardPage").then((m) => ({
    default: m.DashboardPage,
  })),
);
const HabitsPage = lazy(() =>
  import("@/features/habits/ui/HabitsPage").then((m) => ({
    default: m.HabitsPage,
  })),
);
const HabitEditorPage = lazy(() =>
  import("@/features/habits/ui/HabitEditorPage").then((m) => ({
    default: m.HabitEditorPage,
  })),
);
const HabitDetailPage = lazy(() =>
  import("@/features/habits/ui/HabitDetailPage").then((m) => ({
    default: m.HabitDetailPage,
  })),
);
const CheckInPage = lazy(() =>
  import("@/features/checkins/ui/CheckInPage").then((m) => ({
    default: m.CheckInPage,
  })),
);
const HistoryPage = lazy(() =>
  import("@/features/history/ui/HistoryPage").then((m) => ({
    default: m.HistoryPage,
  })),
);
const AnalyticsPage = lazy(() =>
  import("@/features/analytics/ui/AnalyticsPage").then((m) => ({
    default: m.AnalyticsPage,
  })),
);
const SuggestionsPage = lazy(() =>
  import("@/features/suggestions/ui/SuggestionsPage").then((m) => ({
    default: m.SuggestionsPage,
  })),
);
const NoticesPage = lazy(() =>
  import("@/features/notices/ui/NoticesPage").then((m) => ({
    default: m.NoticesPage,
  })),
);
const ProfilePage = lazy(() =>
  import("@/features/profile/ui/ProfilePage").then((m) => ({
    default: m.ProfilePage,
  })),
);
const ConnectedHabitsPage = lazy(() =>
  import("@/features/habits/ui/ConnectedHabitsPage").then((m) => ({
    default: m.ConnectedHabitsPage,
  })),
);
const InstallPage = lazy(() =>
  import("./pwa/InstallPage").then((m) => ({ default: m.InstallPage })),
);
const AchievementsPage = lazy(() =>
  import("@/features/achievements/ui/AchievementsPage").then((m) => ({
    default: m.AchievementsPage,
  })),
);

function LazyRoute({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="qc-route-loading" role="status" aria-live="polite">
          Cargando vista…
        </div>
      }
    >
      {children}
    </Suspense>
  );
}

function RouteError() {
  return (
    <main className="welcome-page">
      <section className="card" role="alert">
        <h1>No pudimos abrir esta vista</h1>
        <p>
          Vuelve al inicio y prueba otra sección. Los datos de esta visita no se
          han enviado.
        </p>
        <Link className="button primary" to="/">
          Volver al inicio
        </Link>
      </section>
    </main>
  );
}
function IdentityCallback() {
  const [params] = useSearchParams();
  const [workspaceHandshake] = useState(() =>
    hasPendingOidcHandshake(params.get("state")),
  );
  return workspaceHandshake ? (
    <SessionPage callback />
  ) : (
    <LazyRoute>
      <ConnectedHabitsPage />
    </LazyRoute>
  );
}
export const routes = [
  { path: "/", element: <WelcomePage />, errorElement: <RouteError /> },
  {
    path: "/instalar",
    element: (
      <LazyRoute>
        <InstallPage />
      </LazyRoute>
    ),
    errorElement: <RouteError />,
  },
  { path: "/auth", element: <AuthPage />, errorElement: <RouteError /> },
  { path: "/login", element: <AuthPage />, errorElement: <RouteError /> },
  {
    path: "/registro",
    element: <AuthPage register />,
    errorElement: <RouteError />,
  },
  {
    path: "/register",
    element: <AuthPage register />,
    errorElement: <RouteError />,
  },
  {
    path: "/recuperar",
    element: <RecoveryPage />,
    errorElement: <RouteError />,
  },
  {
    path: "/conoce",
    element: (
      <LazyRoute>
        <AboutPage />
      </LazyRoute>
    ),
    errorElement: <RouteError />,
  },
  {
    path: "/equipo",
    element: (
      <LazyRoute>
        <AboutPage team />
      </LazyRoute>
    ),
    errorElement: <RouteError />,
  },
  {
    path: "/conexion",
    element: (
      <LazyRoute>
        <ConnectedHabitsPage />
      </LazyRoute>
    ),
    errorElement: <RouteError />,
  },
  {
    path: "/auth/callback",
    element: <IdentityCallback />,
    errorElement: <RouteError />,
  },
  {
    path: "/sesion/:estado",
    element: <SessionPage />,
    errorElement: <RouteError />,
  },
  {
    element: <MainLayout />,
    errorElement: <RouteError />,
    children: [
      {
        path: "/hoy",
        element: (
          <LazyRoute>
            <DashboardPage />
          </LazyRoute>
        ),
      },
      {
        path: "/dashboard",
        element: (
          <LazyRoute>
            <DashboardPage />
          </LazyRoute>
        ),
      },
      {
        path: "/habitos",
        element: (
          <LazyRoute>
            <HabitsPage />
          </LazyRoute>
        ),
      },
      {
        path: "/nuevo",
        element: (
          <LazyRoute>
            <HabitEditorPage />
          </LazyRoute>
        ),
      },
      {
        path: "/detalle/:habitId",
        element: (
          <LazyRoute>
            <HabitDetailPage />
          </LazyRoute>
        ),
      },
      {
        path: "/editar/:habitId",
        element: (
          <LazyRoute>
            <HabitEditorPage />
          </LazyRoute>
        ),
      },
      {
        path: "/check-ins/:habitId?",
        element: (
          <LazyRoute>
            <CheckInPage />
          </LazyRoute>
        ),
      },
      {
        path: "/historial",
        element: (
          <LazyRoute>
            <HistoryPage />
          </LazyRoute>
        ),
      },
      {
        path: "/analisis",
        element: (
          <LazyRoute>
            <AnalyticsPage />
          </LazyRoute>
        ),
      },
      {
        path: "/logros",
        element: (
          <LazyRoute>
            <AchievementsPage />
          </LazyRoute>
        ),
      },
      {
        path: "/sugerencias",
        element: (
          <LazyRoute>
            <SuggestionsPage />
          </LazyRoute>
        ),
      },
      {
        path: "/avisos",
        element: (
          <LazyRoute>
            <NoticesPage />
          </LazyRoute>
        ),
      },
      {
        path: "/ajustes",
        element: (
          <LazyRoute>
            <ProfilePage />
          </LazyRoute>
        ),
      },
      {
        path: "*",
        element: (
          <StatePanel
            title="Esta página no está aquí"
            description="Revisa el enlace o vuelve a una sección disponible."
          />
        ),
      },
    ],
  },
];
export function AppRouter() {
  const [router] = useState(() => createBrowserRouter(routes));
  return <RouterProvider router={router} />;
}
