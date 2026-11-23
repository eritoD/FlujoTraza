/** "Checklist por área" de la ficha: las 15 tareas agrupadas por área, con dependencias y cierre. */
import { Fragment } from "react";
import { MarcaTarea } from "@/components/MarcaTarea";
import { AREAS, TAREAS, TAREA_POR_ID } from "@/domain/constantes";
import { fmt, fmtRel } from "@/domain/fechas";
import type { Contexto, Ingreso, TareaIngreso } from "@/domain/types";

function Cierre({ k }: { k: TareaIngreso }) {
  if (k.cerradaEl) {
    return (
      <>
        <span className="num">{fmt(k.cerradaEl)}</span>
        {k.atraso ? (
          <>
            {" "}
            <span className="warn-t">+{k.atraso}</span>
          </>
        ) : null}
      </>
    );
  }
  if (k.estado === "vencida") return <span className="crit-t">Vencida +{k.atraso}</span>;
  if (k.estado === "bloqueada") return <span className="sub">En espera</span>;
  if (k.estado === "anulada") return <span className="sub">Anulada</span>;
  return <span className="sub">Pendiente</span>;
}

export function ChecklistAreas({ ingreso: t, contexto }: { ingreso: Ingreso; contexto: Contexto }) {
  const persona = (id: string) => contexto.personas.find((p) => p.id === id)?.nombre ?? id;
  return (
    <div>
      <h4>Checklist por área</h4>
      <div className="tbl-wrap">
        <table>
          <thead>
            <tr>
              <th />
              <th>Tarea</th>
              <th>Responsable</th>
              <th>Plazo</th>
              <th>Cierre</th>
            </tr>
          </thead>
          <tbody>
            {AREAS.map((a) => (
              <Fragment key={a.id}>
                <tr className="areah">
                  <td colSpan={5}>{a.nombre}</td>
                </tr>
                {TAREAS.filter((d) => d.areaId === a.id).map((d) => {
                  const k = t.tareas[d.id];
                  return (
                    <tr key={d.id}>
                      <td>
                        <MarcaTarea tarea={k} contexto={contexto} />
                      </td>
                      <td>
                        {d.nombre}
                        {d.deps.length ? <div className="sub">Requiere: {d.deps.map((x) => TAREA_POR_ID[x].nombre).join(", ")}</div> : null}
                      </td>
                      <td className="sub">{persona(k.responsableId)}</td>
                      <td className="num">
                        {fmt(k.plazo)} <span className="sub mono">{fmtRel(d.offset)}</span>
                      </td>
                      <td>
                        <Cierre k={k} />
                      </td>
                    </tr>
                  );
                })}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
