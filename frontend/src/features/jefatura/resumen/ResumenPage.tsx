/**
 * Pestaña Resumen de la jefatura (renderResumen del prototipo): KPI, dónde están los técnicos,
 * días hábiles a operativo, cumplimiento por área y del flujo, bloque de Logística (paquete D)
 * y pendientes por responsable. Los cálculos viven en domain/metricas.ts.
 */
import { useMemo } from "react";
import { EstadoCarga } from "@/components/EstadoCarga";
import { LeyendaSeries, type SerieLeyenda } from "@/components/graficos/LeyendaSeries";
import { Panel } from "@/components/Panel";
import { diasPorGrupo, kpis, pendientesPorResponsable, reglasDeFlujo } from "@/domain/metricas";
import { BloqueLogistica } from "@/features/avisos/BloqueLogistica";
import { useFiltrosJefatura } from "../useFiltrosJefatura";
import { useIngresosFiltrados } from "../useIngresosFiltrados";
import { BarraEstados } from "./BarraEstados";
import { CumplimientoAreas } from "./CumplimientoAreas";
import { GraficoDias } from "./GraficoDias";
import { Kpis } from "./Kpis";
import { PendientesResponsable } from "./PendientesResponsable";
import { ReglasFlujo } from "./ReglasFlujo";

/** Leyenda del gráfico de días: promedio (sólida) y máximo (punteada). */
const SERIES_DIAS: readonly SerieLeyenda[] = [
  { texto: "Promedio", color: "var(--graf-1)" },
  { texto: "Máximo", color: "var(--graf-2)", trazo: "punteada" },
];

export default function ResumenPage() {
  const { filtrados, sinFiltroEstado, filtros, contexto, cargando, error, reintentar } = useIngresosFiltrados();
  const { irConFiltro } = useFiltrosJefatura();

  const datos = useMemo(() => {
    if (!contexto) return null;
    const live = filtrados.filter((t) => t.estado !== "cancelado");
    return {
      live,
      kpis: kpis(filtrados, contexto.hoy).kpis,
      reglas: reglasDeFlujo(live, contexto.hoy, contexto.feriados),
      dias: diasPorGrupo(live, contexto.grupos, filtros.grupoId),
      pendientes: pendientesPorResponsable(live, contexto),
    };
  }, [filtrados, contexto, filtros.grupoId]);

  if (error) return <EstadoCarga error={error} onReintentar={reintentar} />;
  if (cargando || !contexto || !datos) return <EstadoCarga />;

  return (
    <section className="view">
      <Kpis kpis={datos.kpis} />

      <div className="grid g-3-2">
        <Panel
          titulo="Días hábiles hasta quedar operativo"
          bajada="Promedio por grupo de ingreso, contado desde el Día D."
          acciones={<LeyendaSeries series={SERIES_DIAS} />}
        >
          <GraficoDias filas={datos.dias} />
        </Panel>
        <Panel
          titulo="Dónde están los técnicos"
          bajada="Estado actual de cada ingreso. Haz clic en un estado para ver el detalle."
        >
          <BarraEstados base={sinFiltroEstado} onElegir={(estado) => irConFiltro("estado", estado)} />
        </Panel>
      </div>

      <div className="grid g-2">
        <Panel
          titulo="Cumplimiento por área"
          bajada="Tareas cerradas dentro del plazo sobre las que ya debían estar cerradas. Meta: 90%."
        >
          <CumplimientoAreas live={datos.live} hoy={contexto.hoy} onElegirArea={(area) => irConFiltro("areaId", area)} />
        </Panel>
        <Panel titulo="Cumplimiento del flujo" bajada="Reglas del proceso de ingreso y cuántos casos las respetan.">
          <ReglasFlujo reglas={datos.reglas} />
        </Panel>
      </div>

      <BloqueLogistica proyectoId={filtros.proyectoId || undefined} grupoId={filtros.grupoId || undefined} />

      <Panel
        titulo="Pendientes por responsable"
        bajada="Tareas vencidas o por vencer, agrupadas por la persona que debe cerrarlas. Ordenado por atraso."
      >
        <div className="tbl-wrap">
          <PendientesResponsable filas={datos.pendientes} contexto={contexto} />
        </div>
      </Panel>
    </section>
  );
}
