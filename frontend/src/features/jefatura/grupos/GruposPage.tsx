/** Pestaña "Grupos de ingreso" (sección GRUPOS + renderGrupos del prototipo). */
import { useMemo, type ReactNode } from "react";
import { EstadoCarga } from "@/components/EstadoCarga";
import { Panel } from "@/components/Panel";
import { Vacio } from "@/components/Vacio";
import type { Grupo, Ingreso } from "@/domain/types";
import { useFiltrosJefatura } from "../useFiltrosJefatura";
import { useIngresosFiltrados } from "../useIngresosFiltrados";
import { CalorVencidas } from "./CalorVencidas";
import { TablaGrupos } from "./TablaGrupos";

export interface FilaGrupo {
  grupo: Grupo;
  /** Técnicos filtrados del grupo, incluido el cancelado si lo hay. */
  miembros: Ingreso[];
}

export default function GruposPage() {
  const { filtrados, contexto, cargando, error, reintentar } = useIngresosFiltrados();
  const { irConFiltro } = useFiltrosJefatura();

  const filas = useMemo<FilaGrupo[]>(
    () =>
      (contexto?.grupos ?? [])
        .map((g) => ({ grupo: g, miembros: filtrados.filter((t) => t.grupoId === g.id) }))
        .filter((r) => r.miembros.length),
    [contexto, filtrados],
  );

  const cuerpo = (tabla: (ctx: NonNullable<typeof contexto>) => ReactNode) => {
    if (error) return <EstadoCarga error={error} onReintentar={reintentar} />;
    if (cargando || !contexto) return <EstadoCarga />;
    if (!filas.length) return <Vacio>Sin grupos para los filtros elegidos.</Vacio>;
    return <div className="tbl-wrap">{tabla(contexto)}</div>;
  };

  return (
    <section className="view">
      <Panel
        titulo="Avance por grupo de ingreso"
        bajada="Cada grupo reúne a los técnicos con el mismo Día D. Meta: operativos en D+5, máximo D+10."
      >
        {cuerpo((ctx) => (
          <TablaGrupos filas={filas} contexto={ctx} onVer={(id) => irConFiltro("grupoId", id)} />
        ))}
      </Panel>
      <Panel
        titulo="Tareas vencidas por grupo y área"
        bajada="Número de tareas vencidas. El color indica el porcentaje de tareas a tiempo del área en ese grupo."
      >
        {cuerpo((ctx) => (
          <CalorVencidas filas={filas} contexto={ctx} />
        ))}
      </Panel>
    </section>
  );
}
