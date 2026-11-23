/**
 * Layout de la vista de jefatura: pestañas (en la barra superior), barra de filtros, línea de
 * filtros activos, la página activa y la ficha lateral del técnico cuando existe ?tecnico=.
 */
import { Suspense } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { Pestanas } from "@/app/AppShell";
import { Drawer } from "@/components/Drawer";
import { EstadoCarga } from "@/components/EstadoCarga";
import { textoFiltrosActivos } from "@/domain/filtros";
import { FichaTecnico } from "./ficha/FichaTecnico";
import { FiltrosJefatura } from "./FiltrosJefatura";
import { useFiltrosJefatura } from "./useFiltrosJefatura";
import { useIngresosFiltrados } from "./useIngresosFiltrados";

const PESTANAS = [
  { ruta: "resumen", texto: "Resumen" },
  { ruta: "seguimiento", texto: "Seguimiento por área" },
  { ruta: "grupos", texto: "Grupos de ingreso" },
] as const;

export default function JefaturaLayout() {
  const { tecnicoId, cerrarTecnico, search } = useFiltrosJefatura();
  const { filtrados, filtros, contexto, cargando } = useIngresosFiltrados();
  const busqueda = search ? `?${search}` : "";

  return (
    <>
      <Pestanas etiqueta="Vistas">
        {PESTANAS.map((p) => (
          <NavLink key={p.ruta} to={{ pathname: `/jefatura/${p.ruta}`, search: busqueda }}>
            {p.texto}
          </NavLink>
        ))}
      </Pestanas>

      <div className="wrap">
        {contexto ? <FiltrosJefatura contexto={contexto} /> : null}
        <div className="active-filters" aria-live="polite">
          {contexto && !cargando ? textoFiltrosActivos(filtros, filtrados.length, contexto) : ""}
        </div>
      </div>

      <main className="wrap">
        <Suspense fallback={<EstadoCarga />}>
          <Outlet />
        </Suspense>
      </main>

      {tecnicoId ? (
        <Drawer etiqueta="Ficha del técnico" onCerrar={cerrarTecnico}>
          <FichaTecnico ingresoId={tecnicoId} onCerrar={cerrarTecnico} />
        </Drawer>
      ) : null}
    </>
  );
}
