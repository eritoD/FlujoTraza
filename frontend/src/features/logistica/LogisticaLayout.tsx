/** Layout de la vista de Logística: pestañas Bandeja / Catastro (en la barra superior) y la página activa. */
import { Suspense } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { Pestanas } from "@/app/AppShell";
import { EstadoCarga } from "@/components/EstadoCarga";

export default function LogisticaLayout() {
  return (
    <>
      <Pestanas etiqueta="Vistas de Logística">
        <NavLink to="/logistica/bandeja">Centro de atención</NavLink>
        <NavLink to="/logistica/catastro">Catastro</NavLink>
      </Pestanas>
      <main className="wrap" style={{ paddingTop: 16 }}>
        <Suspense fallback={<EstadoCarga />}>
          <Outlet />
        </Suspense>
      </main>
    </>
  );
}
