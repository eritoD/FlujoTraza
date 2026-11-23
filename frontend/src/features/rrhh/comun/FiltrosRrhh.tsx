/** Barra de filtros de RRHH: proyecto, grupo de ingreso y búsqueda (nombre o RUT). */
import { Boton } from "@/components/Boton";
import { Campo } from "@/components/Campo";
import { fmt } from "@/domain/fechas";
import type { Contexto } from "@/domain/types";
import { useFiltrosRrhh } from "./useFiltrosRrhh";
import css from "./comun.module.css";

export function FiltrosRrhh({ contexto, conBusqueda = true }: { contexto: Contexto; conBusqueda?: boolean }) {
  const { filtros, setFiltro, limpiar, hay } = useFiltrosRrhh();
  return (
    <div className={`filters ${css.filtros}`}>
      <Campo etiqueta="Proyecto" htmlFor="rf-proyecto">
        <select id="rf-proyecto" value={filtros.proyectoId} onChange={(e) => setFiltro("proyectoId", e.target.value)}>
          <option value="">Todos los proyectos</option>
          {contexto.proyectos.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre}
            </option>
          ))}
        </select>
      </Campo>
      <Campo etiqueta="Grupo de ingreso" htmlFor="rf-grupo">
        <select id="rf-grupo" value={filtros.grupoId} onChange={(e) => setFiltro("grupoId", e.target.value)}>
          <option value="">Todos los grupos</option>
          {contexto.grupos.map((g) => (
            <option key={g.id} value={g.id}>
              {`${g.nombre} (D ${fmt(g.diaD)})`}
            </option>
          ))}
        </select>
      </Campo>
      {conBusqueda ? (
        <Campo etiqueta="Buscar persona" htmlFor="rf-q" className={css.buscar}>
          <input
            id="rf-q"
            type="search"
            placeholder="Nombre o RUT"
            value={filtros.q}
            onChange={(e) => setFiltro("q", e.target.value)}
          />
        </Campo>
      ) : null}
      <Boton onClick={limpiar} disabled={!hay}>
        Limpiar filtros
      </Boton>
    </div>
  );
}
