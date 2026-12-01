/**
 * Tabla de rutas (ARQUITECTURA.md §9 y PLAN-V2.md), con carga diferida por página.
 * Ningún paquete agrega rutas: ya están todas aquí (v2 agregó /rrhh/* y /capacitacion/*).
 *
 * createBrowserRouter exige que el servidor devuelva index.html para cualquier ruta.
 * Si se publica como archivos estáticos sin esa regla, cambiar a createHashRouter.
 */
import { lazy } from "react";
import { createBrowserRouter, Navigate, useLocation } from "react-router-dom";
import JefaturaLayout from "@/features/jefatura/JefaturaLayout";
import LogisticaLayout from "@/features/logistica/LogisticaLayout";
import RrhhLayout from "@/features/rrhh/RrhhLayout";
import CapacitacionLayout from "@/features/capacitacion/CapacitacionLayout";
import { AppShell } from "./AppShell";
import NoEncontrado from "./NoEncontrado";
import { portadaDe, useSesion } from "./SesionContext";

const ResumenPage = lazy(() => import("@/features/jefatura/resumen/ResumenPage"));
const SeguimientoPage = lazy(() => import("@/features/jefatura/seguimiento/SeguimientoPage"));
const GruposPage = lazy(() => import("@/features/jefatura/grupos/GruposPage"));
const BandejaPage = lazy(() => import("@/features/logistica/bandeja/BandejaPage"));
const SolicitudPage = lazy(() => import("@/features/logistica/solicitud/SolicitudPage"));
const ImportarEntregasPage = lazy(() => import("@/features/logistica/entregas/ImportarEntregasPage"));
const PipelinePage = lazy(() => import("@/features/rrhh/PipelinePage"));
const PersonaPage = lazy(() => import("@/features/rrhh/PersonaPage"));
const AcreditacionPage = lazy(() => import("@/features/acreditacion/AcreditacionPage"));
const PreavisosPage = lazy(() => import("@/features/coordinacion/PreavisosPage"));
const CumplimientoRrhhPage = lazy(() => import("@/features/rrhh/CumplimientoRrhhPage"));
const AgendaPage = lazy(() => import("@/features/capacitacion/AgendaPage"));
const SesionPage = lazy(() => import("@/features/capacitacion/SesionPage"));
const BloqueosPage = lazy(() => import("@/features/capacitacion/BloqueosPage"));
const CumplimientoCapacitacionPage = lazy(() => import("@/features/capacitacion/CumplimientoCapacitacionPage"));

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
          { path: "catastro", element: <Navigate to="/logistica/bandeja?modo=tecnicos" replace /> },
          { path: "importar-entregas", element: <ImportarEntregasPage /> },
        ],
      },
      {
        path: "rrhh",
        element: <RrhhLayout />,
        children: [
          { index: true, element: <RedirigirA ruta="/rrhh/pipeline" /> },
          { path: "pipeline", element: <PipelinePage /> },
          { path: "nuevo", element: <Navigate to="/acreditacion" replace /> },
          { path: "personas/:ingresoId", element: <PersonaPage /> },
          { path: "cumplimiento", element: <CumplimientoRrhhPage /> },
        ],
      },
      {
        path: "capacitacion",
        element: <CapacitacionLayout />,
        children: [
          { index: true, element: <RedirigirA ruta="/capacitacion/agenda" /> },
          { path: "agenda", element: <AgendaPage /> },
          { path: "sesiones/:sesionId", element: <SesionPage /> },
          { path: "bloqueos", element: <BloqueosPage /> },
          { path: "cumplimiento", element: <CumplimientoCapacitacionPage /> },
        ],
      },
      { path: "acreditacion", element: <AcreditacionPage /> },
      { path: "preavisos", element: <PreavisosPage /> },
      { path: "ti", element: <PreavisosPage area="ti" /> },
      { path: "flota", element: <PreavisosPage area="flota" /> },
      { path: "*", element: <NoEncontrado /> },
    ],
  },
]);
