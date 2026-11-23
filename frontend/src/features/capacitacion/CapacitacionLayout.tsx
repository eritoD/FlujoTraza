/** Layout de la vista de Capacitación: pestañas (en la barra lateral) y la página activa. */
import { Suspense } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Pestanas } from "@/app/AppShell";
import { EstadoCarga } from "@/components/EstadoCarga";

export default function CapacitacionLayout() {
  const { pathname } = useLocation();
  // El detalle de una sesión pertenece a la agenda: la pestaña queda marcada.
  const enSesion = pathname.startsWith("/capacitacion/sesiones/");
  return (
    <>
      <Pestanas etiqueta="Vistas de Capacitación">
        {enSesion ? (
          <Link to="/capacitacion/agenda" aria-current="page" className="active">
            Agenda
          </Link>
        ) : (
          <NavLink to="/capacitacion/agenda">Agenda</NavLink>
        )}
        <NavLink to="/capacitacion/bloqueos">Bloqueos CAEM práctico</NavLink>
        <NavLink to="/capacitacion/cumplimiento">Cumplimiento</NavLink>
      </Pestanas>
      <main className="wrap" style={{ paddingTop: 16 }}>
        <Suspense fallback={<EstadoCarga />}>
          <Outlet />
        </Suspense>
      </main>
    </>
  );
}
