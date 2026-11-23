/** Layout de la vista de RRHH: pestañas (en la barra lateral) y la página activa. */
import { Suspense } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { Pestanas } from "@/app/AppShell";
import { EstadoCarga } from "@/components/EstadoCarga";

export default function RrhhLayout() {
  return (
    <>
      <Pestanas etiqueta="Vistas de RRHH">
        <NavLink to="/rrhh/pipeline">Órdenes de ingreso</NavLink>
        <NavLink to="/rrhh/nuevo">Nueva orden</NavLink>
        <NavLink to="/rrhh/cumplimiento">Cumplimiento</NavLink>
      </Pestanas>
      <main className="wrap" style={{ paddingTop: 16 }}>
        <Suspense fallback={<EstadoCarga />}>
          <Outlet />
        </Suspense>
      </main>
    </>
  );
}
