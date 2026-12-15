import {
  createBrowserRouter,
  RouterProvider,
  Link,
  Navigate,
} from "react-router-dom";
import { lazy, Suspense, useEffect, useState } from "react";
import { useDemo } from "./DemoProvider";
import { StatePanel } from "@/shared/ui/StatePanel";

const MainLayout = lazy(() => import("./layout/MainLayout").then((m) => ({ default: m.MainLayout })));
const WelcomePage = lazy(() => import("@/features/identity/ui/WelcomePage").then((m) => ({ default: m.WelcomePage })));
const AuthPage = lazy(() => import("@/features/identity/ui/IdentityPages").then((m) => ({ default: m.AuthPage })));
const SessionPage = lazy(() => import("@/features/identity/ui/IdentityPages").then((m) => ({ default: m.SessionPage })));
const AboutPage = lazy(() => import("@/features/identity/ui/IdentityPages").then((m) => ({ default: m.AboutPage })));
const DashboardPage = lazy(() => import("@/features/dashboard/ui/DashboardPage").then((m) => ({ default: m.DashboardPage })));
const HabitsPage = lazy(() => import("@/features/habits/ui/HabitsPage").then((m) => ({ default: m.HabitsPage })));
const HabitEditorPage = lazy(() => import("@/features/habits/ui/HabitEditorPage").then((m) => ({ default: m.HabitEditorPage })));
const HabitDetailPage = lazy(() => import("@/features/habits/ui/HabitDetailPage").then((m) => ({ default: m.HabitDetailPage })));
const CheckInPage = lazy(() => import("@/features/checkins/ui/CheckInPage").then((m) => ({ default: m.CheckInPage })));
const HistoryPage = lazy(() => import("@/features/history/ui/HistoryPage").then((m) => ({ default: m.HistoryPage })));
const AnalyticsPage = lazy(() => import("@/features/analytics/ui/AnalyticsPage").then((m) => ({ default: m.AnalyticsPage })));
const SuggestionsPage = lazy(() => import("@/features/suggestions/ui/SuggestionsPage").then((m) => ({ default: m.SuggestionsPage })));
const NoticesPage = lazy(() => import("@/features/notices/ui/NoticesPage").then((m) => ({ default: m.NoticesPage })));
const ProfilePage = lazy(() => import("@/features/profile/ui/ProfilePage").then((m) => ({ default: m.ProfilePage })));
const ConnectedHabitsPage = lazy(() => import("@/features/habits/ui/ConnectedHabitsPage").then((m) => ({ default: m.ConnectedHabitsPage })));
const InstallPage = lazy(() => import("./pwa/InstallPage").then((m) => ({ default: m.InstallPage })));
const AchievementsPage = lazy(() => import("@/features/achievements/ui/AchievementsPage").then((m) => ({ default: m.AchievementsPage })));
const AmigosPage = lazy(() => import("@/features/social/ui/AmigosPage").then((m) => ({ default: m.AmigosPage })));

function RouteLoading() {
  return <p className="welcome-page" role="status">Cargando vista...</p>;
}
function DemoEntry() {
  const { demonstration, beginDemonstration, state } = useDemo();
  useEffect(() => { beginDemonstration(); }, [beginDemonstration]);
  return demonstration || state.session ? <Navigate to="/hoy" replace /> : <RouteLoading />;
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
export const routes = [
  { path: "/demo", element: <DemoEntry />, errorElement: <RouteError /> },
  { path: "/", element: <WelcomePage />, errorElement: <RouteError /> },
  { path: "/instalar", element: <InstallPage />, errorElement: <RouteError /> },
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
    element: <AuthPage recovery />,
    errorElement: <RouteError />,
  },
  { path: "/conoce", element: <AboutPage />, errorElement: <RouteError /> },
  {
    path: "/equipo",
    element: <AboutPage team />,
    errorElement: <RouteError />,
  },
  {
    path: "/conexion",
    element: <ConnectedHabitsPage />,
    errorElement: <RouteError />,
  },
  {
    path: "/auth/callback",
    element: <ConnectedHabitsPage />,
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
      { path: "/hoy", element: <DashboardPage /> },
      { path: "/dashboard", element: <DashboardPage /> },
      { path: "/habitos", element: <HabitsPage /> },
      { path: "/nuevo", element: <HabitEditorPage /> },
      { path: "/detalle/:habitId", element: <HabitDetailPage /> },
      { path: "/editar/:habitId", element: <HabitEditorPage /> },
      { path: "/check-ins/:habitId?", element: <CheckInPage /> },
      { path: "/historial", element: <HistoryPage /> },
      { path: "/analisis", element: <AnalyticsPage /> },
      { path: "/logros", element: <AchievementsPage /> },
      { path: "/amigos", element: <AmigosPage /> },
      { path: "/sugerencias", element: <SuggestionsPage /> },
      { path: "/avisos", element: <NoticesPage /> },
      { path: "/ajustes", element: <ProfilePage /> },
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
  return (
    <Suspense fallback={<RouteLoading />}>
      <RouterProvider router={router} />
    </Suspense>
  );
}
