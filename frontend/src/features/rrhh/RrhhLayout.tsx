/**
 * Layout de la vista de RRHH: pestañas (en la barra lateral) y la página activa.
 * La ficha de una persona cuelga de "Órdenes de ingreso" (la pestaña queda marcada). Los filtros de
 * proyecto y grupo viajan entre Órdenes y Cumplimiento.
 */
import { Suspense } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { Pestanas } from "@/app/AppShell";
import { EstadoCarga } from "@/components/EstadoCarga";

export default function RrhhLayout() {
  const { pathname, search } = useLocation();
  const p = new URLSearchParams(search);
  const filtros = new URLSearchParams();
  for (const k of ["proyecto", "grupo"]) {
    const v = p.get(k);
    if (v) filtros.set(k, v);
  }
  const conFiltros = filtros.toString() ? `?${filtros}` : "";
  const actual = (activa: boolean) => (activa ? ("page" as const) : undefined);

  return (
    <>
      <Pestanas etiqueta="Vistas de RRHH">
        <Link
          to={`/rrhh/pipeline${conFiltros}`}
          aria-current={actual(pathname.startsWith("/rrhh/pipeline") || pathname.startsWith("/rrhh/personas"))}
        >
          Órdenes de ingreso
        </Link>
        <Link to="/rrhh/nuevo" aria-current={actual(pathname.startsWith("/rrhh/nuevo"))}>
          Nueva orden
        </Link>
        <Link to={`/rrhh/cumplimiento${conFiltros}`} aria-current={actual(pathname.startsWith("/rrhh/cumplimiento"))}>
          Cumplimiento
        </Link>
      </Pestanas>
      <main className="wrap" style={{ paddingTop: 16 }}>
        <Suspense fallback={<EstadoCarga />}>
          <Outlet />
        </Suspense>
      </main>
    </>
  );
}
