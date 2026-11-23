import { Boton } from "@/components/Boton";
import { Campo } from "@/components/Campo";
import { TIPOS_SOLICITUD, TIPO_SOLICITUD } from "@/domain/constantes";
import type { Contexto, TipoSolicitud } from "@/domain/types";
import { fmtCorto } from "@/domain/fechas";
import { gruposOrdenados, ORDENES, type FiltroBandeja, type Orden } from "./vistas";
import css from "./bandeja.module.css";

interface Props {
  filtro: FiltroBandeja;
  contexto: Contexto | undefined;
  orden: Orden;
  onCambiar: (cambio: Partial<FiltroBandeja>) => void;
  onOrden: (orden: Orden) => void;
  onLimpiar: () => void;
  ocultarOrden?: boolean;
  busquedaTecnico?: boolean;
}

/** Filtros de la bandeja: tipo, proyecto, grupo de ingreso, búsqueda y orden. */
export function FiltrosBandeja({ filtro, contexto, orden, onCambiar, onOrden, onLimpiar, ocultarOrden, busquedaTecnico }: Props) {
  const activos = Boolean(filtro.tipo || filtro.proyectoId || filtro.grupoId || filtro.q);
  return (
    <div className={`filters ${css.filtros}`}>
      <Campo etiqueta="Qué se pide" htmlFor="bandeja-tipo">
        <select id="bandeja-tipo" value={filtro.tipo} onChange={(e) => onCambiar({ tipo: e.target.value as TipoSolicitud | "" })}>
          <option value="">Todo</option>
          {TIPOS_SOLICITUD.map((t) => (
            <option key={t} value={t}>
              {TIPO_SOLICITUD[t].nombre}
            </option>
          ))}
        </select>
      </Campo>
      <Campo etiqueta="Proyecto" htmlFor="bandeja-proyecto">
        <select id="bandeja-proyecto" value={filtro.proyectoId} onChange={(e) => onCambiar({ proyectoId: e.target.value })}>
          <option value="">Todos los proyectos</option>
          {contexto?.proyectos.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre}
            </option>
          ))}
        </select>
      </Campo>
      <Campo etiqueta="Grupo de ingreso" htmlFor="bandeja-grupo">
        <select id="bandeja-grupo" value={filtro.grupoId} onChange={(e) => onCambiar({ grupoId: e.target.value })}>
          <option value="">Todos los grupos</option>
          {gruposOrdenados(contexto).map((g) => (
            <option key={g.id} value={g.id}>
              {g.nombre} · Día D {fmtCorto(g.diaD)}
            </option>
          ))}
        </select>
      </Campo>
      {!ocultarOrden && <Campo etiqueta="Ordenar por" htmlFor="bandeja-orden">
        <select id="bandeja-orden" value={orden} onChange={(e) => onOrden(e.target.value as Orden)}>
          {ORDENES.map((o) => (
            <option key={o.id} value={o.id}>
              {o.texto}
            </option>
          ))}
        </select>
      </Campo>}
      <Campo etiqueta="Buscar" htmlFor="bandeja-q" className={css.buscar}>
        <input
          id="bandeja-q"
          type="search"
          placeholder={busquedaTecnico ? "Nombre o RUT del técnico" : "Folio, proyecto o técnico"}
          value={filtro.q}
          onChange={(e) => onCambiar({ q: e.target.value })}
        />
      </Campo>
      {activos ? (
        <Boton variante="link" onClick={onLimpiar} className={css.limpiar}>
          Limpiar filtros
        </Boton>
      ) : null}
    </div>
  );
}
