/** Las 15 tareas de la persona agrupadas por área. Solo lectura: RRHH actúa desde "Firma de contrato". */
import { Fragment } from "react";
import { MarcaTarea } from "@/components/MarcaTarea";
import { AREAS, TAREAS, TAREA_POR_ID } from "@/domain/constantes";
import { fmt, fmtRel } from "@/domain/fechas";
import type { Contexto, Ingreso, TareaIngreso } from "@/domain/types";
import { nombrePersona } from "../comun/apoyo";
import css from "./persona.module.css";

function Cierre({ k }: { k: TareaIngreso }) {
  if (k.cerradaEl) {
    return (
      <>
        <span className="num">{fmt(k.cerradaEl)}</span>
        {k.atraso ? <span className="warn-t"> +{k.atraso}</span> : null}
      </>
    );
  }
  if (k.estado === "vencida") return <span className="crit-t">Vencida +{k.atraso}</span>;
  if (k.estado === "porvencer") return <span className="warn-t">Por vencer</span>;
  if (k.estado === "bloqueada") return <span className="sub">En espera</span>;
  if (k.estado === "anulada") return <span className="sub">Anulada</span>;
  return <span className="sub">Pendiente</span>;
}

export function ChecklistPersona({ ingreso: t, contexto: ctx }: { ingreso: Ingreso; contexto: Contexto }) {
  return (
    <section className="panel" aria-labelledby="checklist-titulo">
      <div className="panel-h">
        <div>
          <h2 id="checklist-titulo">Checklist por área</h2>
          <p>
            {t.resumen.nCerradas} de {TAREAS.length} tareas cerradas. Las de otras áreas son de solo lectura.
          </p>
        </div>
      </div>
      <div className={`tbl-wrap ${css.checklist}`}>
        <table>
          <thead>
            <tr>
              <th>
                <span className={css.oculto}>Estado</span>
              </th>
              <th>Tarea</th>
              <th>Plazo</th>
              <th>Cierre</th>
            </tr>
          </thead>
          <tbody>
            {AREAS.map((a) => (
              <Fragment key={a.id}>
                <tr className={css.filaArea} data-propia={a.id === "rrhh" ? "" : undefined}>
                  <th colSpan={4} scope="colgroup">
                    {a.nombre}
                    {a.id === "rrhh" ? <span className={css.tuArea}>Tu área</span> : null}
                  </th>
                </tr>
                {TAREAS.filter((d) => d.areaId === a.id).map((d) => {
                  const k = t.tareas[d.id];
                  return (
                    <tr key={d.id} data-propia={a.id === "rrhh" ? "" : undefined}>
                      <td className={css.cMarca}>
                        <MarcaTarea tarea={k} contexto={ctx} />
                      </td>
                      <td>
                        {d.nombre}
                        <div className="sub">
                          {nombrePersona(ctx, k.responsableId)}
                          {d.deps.length ? ` · Requiere: ${d.deps.map((x) => TAREA_POR_ID[x].nombre).join(", ")}` : ""}
                        </div>
                      </td>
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
    </section>
  );
}
