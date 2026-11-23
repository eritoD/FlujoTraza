/** Los seis pasos del ingreso con sus fechas y la meta de operativo (bloque "Recorrido" de openTech). */
import { ESTADO_INGRESO_POR_ID, FLUJO_INGRESO, META_DIAS_OPERATIVO, TAREAS } from "@/domain/constantes";
import { fmt, maxFecha, minFecha, sumarHabiles } from "@/domain/fechas";
import type { Contexto, EstadoIngresoId, ISODate, Ingreso } from "@/domain/types";

/** Fecha de cada paso del recorrido (stepDate del prototipo). */
function fechasDePasos(t: Ingreso, hoy: ISODate): Partial<Record<EstadoIngresoId, ISODate | null>> {
  const T = t.tareas;
  // minDone: primera tarea cerrada distinta del contrato.
  const primeraOtra = minFecha(...TAREAS.filter((d) => d.id !== "contrato").map((d) => T[d.id].cerradaEl));
  return {
    preaviso: t.preAviso,
    contratado: T.contrato.cerradaEl,
    preparacion: t.estado !== "preaviso" && t.estado !== "contratado" ? maxFecha(T.contrato.cerradaEl, primeraOtra) : null,
    induccion: hoy >= t.diaD ? t.diaD : null,
    equipamiento: T.caemPr.cerradaEl,
    operativo: t.resumen.fechaOperativo,
  };
}

export function Recorrido({ ingreso: t, contexto }: { ingreso: Ingreso; contexto: Pick<Contexto, "hoy" | "feriados"> }) {
  const cur = FLUJO_INGRESO.indexOf(t.estado);
  const fechas = fechasDePasos(t, contexto.hoy);
  return (
    <div>
      <h4>Recorrido</h4>
      <div className="steps">
        {FLUJO_INGRESO.map((s, i) => {
          const f = fechas[s];
          const nota =
            i <= cur && f
              ? fmt(f)
              : s === "operativo" && t.estado !== "operativo"
                ? "meta " + fmt(sumarHabiles(t.diaD, META_DIAS_OPERATIVO, contexto.feriados))
                : "";
          return (
            <div key={s} className={i < cur ? "done" : i === cur ? "cur" : ""} aria-current={i === cur ? "step" : undefined}>
              {ESTADO_INGRESO_POR_ID[s].nombre}
              <small>{nota}</small>
            </div>
          );
        })}
      </div>
    </div>
  );
}
