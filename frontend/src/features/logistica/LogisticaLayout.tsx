/** Centro de seguimiento e importación de confirmaciones de Logística. */
import { Suspense } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { Pestanas } from "@/app/AppShell";
import { EstadoCarga } from "@/components/EstadoCarga";

export default function LogisticaLayout() {
  return (
    <>
      <Pestanas etiqueta="Vistas de Logística">
        <NavLink to="/logistica/bandeja">Centro de atención</NavLink>
        <NavLink to="/logistica/importar-entregas">Importar entregas</NavLink>
      </Pestanas>
      <main className="wrap" style={{ paddingTop: 16 }}>
        <Suspense fallback={<EstadoCarga />}>
          <Outlet />
        </Suspense>
      </main>
    </>
  );
}
