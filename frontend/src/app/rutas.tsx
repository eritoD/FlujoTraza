/**
 * Tabla de rutas (ARQUITECTURA.md §9), con carga diferida por página.
 * Ningún paquete agrega rutas: ya están todas aquí.
 *
 * createBrowserRouter exige que el servidor devuelva index.html para cualquier ruta.
 * Si se publica como archivos estáticos sin esa regla, cambiar a createHashRouter.
 */
import { lazy } from "react";
import { createBrowserRouter, Navigate, useLocation } from "react-router-dom";
import JefaturaLayout from "@/features/jefatura/JefaturaLayout";
import LogisticaLayout from "@/features/logistica/LogisticaLayout";
import { AppShell } from "./AppShell";
import NoEncontrado from "./NoEncontrado";
import { portadaDe, useSesion } from "./SesionContext";

const ResumenPage = lazy(() => import("@/features/jefatura/resumen/ResumenPage"));
const SeguimientoPage = lazy(() => import("@/features/jefatura/seguimiento/SeguimientoPage"));
const GruposPage = lazy(() => import("@/features/jefatura/grupos/GruposPage"));
const BandejaPage = lazy(() => import("@/features/logistica/bandeja/BandejaPage"));
const SolicitudPage = lazy(() => import("@/features/logistica/solicitud/SolicitudPage"));
const CatastroPage = lazy(() => import("@/features/logistica/catastro/CatastroPage"));

/** "/" → portada del rol guardado. */
function RedirigirPortada() {
  const { sesion } = useSesion();
  return <Navigate to={portadaDe(sesion.rol)} replace />;
}

/** Redirige conservando los parámetros de consulta (filtros). */
function RedirigirA({ ruta }: { ruta: string }) {
  const { search } = useLocation();
  return <Navigate to={{ pathname: ruta, search }} replace />;
}

export const router = createBrowserRouter([
  {
    path: "/",
    element: <AppShell />,
    children: [
      { index: true, element: <RedirigirPortada /> },
      {
        path: "jefatura",
        element: <JefaturaLayout />,
        children: [
          { index: true, element: <RedirigirA ruta="/jefatura/resumen" /> },
          { path: "resumen", element: <ResumenPage /> },
          { path: "seguimiento", element: <SeguimientoPage /> },
          { path: "grupos", element: <GruposPage /> },
        ],
      },
      // Detalle en modo lectura desde los avisos: fuera del layout de filtros de jefatura.
      {
        path: "jefatura/solicitudes/:id",
        element: (
          <main className="wrap" style={{ paddingTop: 16 }}>
            <SolicitudPage modo="lectura" />
          </main>
        ),
      },
      {
        path: "logistica",
        element: <LogisticaLayout />,
        children: [
          { index: true, element: <RedirigirA ruta="/logistica/bandeja" /> },
          { path: "bandeja", element: <BandejaPage /> },
          { path: "solicitudes/:id", element: <SolicitudPage modo="gestion" /> },
          { path: "catastro", element: <CatastroPage /> },
        ],
      },
      { path: "*", element: <NoEncontrado /> },
    ],
  },
]);
