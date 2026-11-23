/** Los cinco filtros de jefatura y "Limpiar filtros" (barra .filters del prototipo). */
import { Boton } from "@/components/Boton";
import { Campo } from "@/components/Campo";
import { ESTADOS_INGRESO, ETIQUETA_FILTRO_RIESGO } from "@/domain/constantes";
import { fmt } from "@/domain/fechas";
import type { AreaId, Contexto, FiltrosJefatura as Filtros } from "@/domain/types";
import { useFiltrosJefatura } from "./useFiltrosJefatura";

export function FiltrosJefatura({ contexto }: { contexto: Contexto }) {
  const { filtros, setFiltro, limpiar } = useFiltrosJefatura();
  return (
    <div className="filters">
      <Campo etiqueta="Proyecto" htmlFor="f-proyecto">
        <select id="f-proyecto" value={filtros.proyectoId} onChange={(e) => setFiltro("proyectoId", e.target.value)}>
          <option value="">Todos los proyectos</option>
          {contexto.proyectos.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre}
            </option>
          ))}
        </select>
      </Campo>
      <Campo etiqueta="Grupo de ingreso" htmlFor="f-grupo">
        <select id="f-grupo" value={filtros.grupoId} onChange={(e) => setFiltro("grupoId", e.target.value)}>
          <option value="">Todos los grupos</option>
          {contexto.grupos.map((g) => (
            <option key={g.id} value={g.id}>
              {`${g.nombre} (D ${fmt(g.diaD)})`}
            </option>
          ))}
        </select>
      </Campo>
      <Campo etiqueta="Estado" htmlFor="f-estado">
        <select id="f-estado" value={filtros.estado} onChange={(e) => setFiltro("estado", e.target.value as Filtros["estado"])}>
          <option value="">Todos los estados</option>
          {ESTADOS_INGRESO.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nombre}
            </option>
          ))}
          <option value="riesgo">{ETIQUETA_FILTRO_RIESGO}</option>
        </select>
      </Campo>
      <Campo etiqueta="Área con pendientes" htmlFor="f-area">
        <select id="f-area" value={filtros.areaId} onChange={(e) => setFiltro("areaId", e.target.value as AreaId | "")}>
          <option value="">Todas las áreas</option>
          {contexto.areas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.nombre}
            </option>
          ))}
        </select>
      </Campo>
      <Campo etiqueta="Buscar técnico" htmlFor="f-q">
        <input id="f-q" type="search" placeholder="Nombre" value={filtros.q} onChange={(e) => setFiltro("q", e.target.value)} />
      </Campo>
      <Boton id="f-clear" onClick={limpiar}>
        Limpiar filtros
      </Boton>
    </div>
  );
}
