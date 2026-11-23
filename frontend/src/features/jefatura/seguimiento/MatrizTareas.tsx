/**
 * Matriz técnico × tareas por área (renderMatrix del prototipo): tres filas de encabezado fijas
 * (áreas, tareas con su offset, "Vencidas en la selección"), primera columna fija y, si se pide,
 * filas de grupo de ingreso.
 */
import type { KeyboardEvent, ReactNode } from "react";
import { BarraAvance } from "@/components/BarraAvance";
import { EstadoIngreso } from "@/components/EstadoIngreso";
import { MarcaTarea } from "@/components/MarcaTarea";
import { SemaforoIngreso } from "@/components/SemaforoIngreso";
import { AREAS, TAREAS } from "@/domain/constantes";
import { diasHabiles, fmt, fmtRel, nombreDia } from "@/domain/fechas";
import { textoDia } from "@/domain/reglasIngreso";
import type { AreaId, Contexto, Ingreso, IngresoId } from "@/domain/types";
import css from "./seguimiento.module.css";

interface MatrizTareasProps {
  /** Técnicos ya filtrados y ordenados. */
  lista: Ingreso[];
  agrupar: boolean;
  contexto: Contexto;
  /** Área del filtro "Área con pendientes": su encabezado se destaca. */
  areaFiltro: AreaId | "";
  onAbrir: (id: IngresoId) => void;
}

const COLUMNAS = AREAS.map((a) => ({ area: a, tareas: TAREAS.filter((t) => t.areaId === a.id) }));
const N_COLUMNAS = 4 + TAREAS.length;

export function MatrizTareas({ lista, agrupar, contexto, areaFiltro, onAbrir }: MatrizTareasProps) {
  const proyectoNombre = (id: string) => contexto.proyectos.find((p) => p.id === id)?.nombre ?? id;

  const fila = (t: Ingreso) => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Enter") onAbrir(t.id);
    };
    return (
      <tr key={t.id} className="click" tabIndex={0} onClick={() => onAbrir(t.id)} onKeyDown={alTeclear}>
        <td className="sticky-col">
          <div className="strong">{t.tecnico.nombre}</div>
          <div className="sub">
            {proyectoNombre(t.proyectoId)} · {textoDia(t)}
          </div>
        </td>
        <td>
          <EstadoIngreso estado={t.estado} />
        </td>
        <td>
          <BarraAvance avance={t.resumen.avance} texto={`${t.resumen.nCerradas}/${TAREAS.length}`} />
        </td>
        <td>
          <SemaforoIngreso ingreso={t} />
        </td>
        {COLUMNAS.map((c) =>
          c.tareas.map((d, i) => (
            <td key={d.id} className={`cellc${i === 0 ? " first-of-area" : ""}`}>
              <MarcaTarea tarea={t.tareas[d.id]} contexto={contexto} />
            </td>
          )),
        )}
      </tr>
    );
  };

  let cuerpo: ReactNode;
  if (agrupar) {
    cuerpo = contexto.grupos.map((g) => {
      const miembros = lista.filter((t) => t.grupoId === g.id);
      if (!miembros.length) return null;
      const v = miembros.reduce((s, t) => s + t.resumen.nVencidas, 0);
      const dd = diasHabiles(g.diaD, contexto.hoy, contexto.feriados);
      return [
        <tr key={`g-${g.id}`} className="group">
          <td colSpan={N_COLUMNAS}>
            <span className="grupo-fijo">
              {g.nombre}{" "}
              <span className={`sub ${css.detalleGrupo}`}>
                · Día D {nombreDia(g.diaD)} {fmt(g.diaD)} · {dd < 0 ? `ingresa en ${-dd} días hábiles` : `hoy es ${fmtRel(dd)}`} ·{" "}
                {miembros.length} técnico{miembros.length > 1 ? "s" : ""}
                {v ? (
                  <>
                    {" · "}
                    <span className="crit-t">{v} tareas vencidas</span>
                  </>
                ) : null}
              </span>
            </span>
          </td>
        </tr>,
        ...miembros.map(fila),
      ];
    });
  } else {
    cuerpo = lista.map(fila);
  }

  return (
    <table>
      <thead>
        <tr>
          <th className="sticky-col" rowSpan={2}>
            Técnico
          </th>
          <th rowSpan={2}>Estado</th>
          <th rowSpan={2}>Avance</th>
          <th rowSpan={2}>Semáforo</th>
          {COLUMNAS.map((c) => (
            <th key={c.area.id} className={`area${areaFiltro === c.area.id ? ` ${css.areaActiva}` : ""}`} colSpan={c.tareas.length}>
              {c.area.nombre}
            </th>
          ))}
        </tr>
        <tr>
          {COLUMNAS.map((c) =>
            c.tareas.map((t, i) => (
              <th key={t.id} className={`task${i === 0 ? " first-of-area" : ""}`} title={t.nombre}>
                {t.corto}
                <small>{fmtRel(t.offset)}</small>
              </th>
            )),
          )}
        </tr>
        <tr className="vrow">
          <th className="sticky-col">Vencidas en la selección</th>
          <th />
          <th />
          <th />
          {COLUMNAS.map((c) =>
            c.tareas.map((t, i) => {
              const n = lista.filter((x) => x.tareas[t.id].estado === "vencida").length;
              return (
                <th key={t.id} className={`c${i === 0 ? " first-of-area" : ""}`}>
                  <span className={n ? "crit-t" : "sub"}>{n || "·"}</span>
                </th>
              );
            }),
          )}
        </tr>
      </thead>
      <tbody>{cuerpo}</tbody>
    </table>
  );
}
