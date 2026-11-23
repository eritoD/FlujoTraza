/**
 * Reglas del ingreso: estado de cada tarea, estado del ingreso y resumen (función derive del prototipo).
 * Lógica pura sobre hechos (plazo y fecha de cierre). Ver ARQUITECTURA.md §4.1.
 */
import { TAREAS, TAREA_POR_ID } from "./constantes";
import { diasHabiles, fmtRel, maxFecha } from "./fechas";
import type {
  EstadoIngresoId,
  EstadoTarea,
  ISODate,
  Ingreso,
  ResumenIngreso,
  TareaDefId,
  TareaIngreso,
} from "./types";

/** Hechos de una tarea: lo que se guarda. El resto se deriva a la fecha de corte. */
export type TareaHechos = Omit<TareaIngreso, "estado" | "atraso" | "bloqueadaPor">;

/** Hechos de un ingreso: lo que se guarda. Estado, resumen y estados de tarea se derivan. */
export interface IngresoHechos extends Omit<Ingreso, "estado" | "resumen" | "tareas"> {
  tareas: Record<TareaDefId, TareaHechos>;
}

export interface EstadoTareaCalculado {
  estado: EstadoTarea;
  atraso: number;
  bloqueadaPor: TareaDefId[];
}

/**
 * Estado de una tarea a la fecha `hoy` (evaluar en este orden):
 * anulada → cerrada (ok/tarde) → bloqueada → vencida → porvencer → pendiente.
 */
export function calcularEstadoTarea(
  defId: TareaDefId,
  tareas: Record<TareaDefId, Pick<TareaHechos, "plazo" | "cerradaEl">>,
  cancelado: boolean,
  hoy: ISODate,
  feriados: readonly ISODate[] = [],
): EstadoTareaCalculado {
  const def = TAREA_POR_ID[defId];
  const k = tareas[defId];
  if (cancelado) return { estado: "anulada", atraso: 0, bloqueadaPor: [] };
  if (k.cerradaEl) {
    const atraso = Math.max(0, diasHabiles(k.plazo, k.cerradaEl, feriados));
    return { estado: atraso > 0 ? "tarde" : "ok", atraso, bloqueadaPor: [] };
  }
  const bloqueadaPor = def.deps.filter((d) => !tareas[d].cerradaEl);
  if (bloqueadaPor.length) {
    const atraso = hoy > k.plazo ? diasHabiles(k.plazo, hoy, feriados) : 0;
    return { estado: "bloqueada", atraso, bloqueadaPor };
  }
  if (hoy > k.plazo) return { estado: "vencida", atraso: diasHabiles(k.plazo, hoy, feriados), bloqueadaPor: [] };
  if (diasHabiles(hoy, k.plazo, feriados) <= 1) return { estado: "porvencer", atraso: 0, bloqueadaPor: [] };
  return { estado: "pendiente", atraso: 0, bloqueadaPor: [] };
}

/** Estado del ciclo de vida del ingreso. */
export function calcularEstadoIngreso(
  h: Pick<IngresoHechos, "cancelado" | "diaD" | "tareas">,
  hoy: ISODate,
): EstadoIngresoId {
  const T = h.tareas;
  if (h.cancelado) return "cancelado";
  if (!T.contrato.cerradaEl) return "preaviso";
  if (hoy < h.diaD) {
    return TAREAS.some((d) => d.id !== "contrato" && T[d.id].cerradaEl) ? "preparacion" : "contratado";
  }
  if (!T.caemPr.cerradaEl) return "induccion";
  return TAREAS.every((d) => T[d.id].cerradaEl) ? "operativo" : "equipamiento";
}

/** Deriva estados de tareas, estado del ingreso y resumen a la fecha de corte. */
export function derivarIngreso(h: IngresoHechos, hoy: ISODate, feriados: readonly ISODate[] = []): Ingreso {
  const tareas = {} as Record<TareaDefId, TareaIngreso>;
  for (const def of TAREAS) {
    const calc = calcularEstadoTarea(def.id, h.tareas, h.cancelado, hoy, feriados);
    tareas[def.id] = { ...h.tareas[def.id], ...calc, bloqueadaPor: [...calc.bloqueadaPor] };
  }
  const estado = calcularEstadoIngreso(h, hoy);
  const lista = TAREAS.map((d) => tareas[d.id]);
  const vencidas = lista.filter((k) => k.estado === "vencida");
  const nVencidas = vencidas.length;
  const nPorVencer = lista.filter((k) => k.estado === "porvencer").length;
  const nCerradas = lista.filter((k) => k.cerradaEl).length;
  let fechaOperativo: ISODate | null = null;
  let diasAOperativo: number | null = null;
  if (estado === "operativo") {
    fechaOperativo = maxFecha(...lista.map((k) => k.cerradaEl));
    diasAOperativo = fechaOperativo ? diasHabiles(h.diaD, fechaOperativo, feriados) : null;
  }
  const resumen: ResumenIngreso = {
    nVencidas,
    nPorVencer,
    nBloqueadasAtrasadas: lista.filter((k) => k.estado === "bloqueada" && k.atraso > 0).length,
    maxAtraso: Math.max(0, ...vencidas.map((k) => k.atraso)),
    nCerradas,
    nTareas: TAREAS.length,
    avance: Math.round((nCerradas / TAREAS.length) * 100),
    dia: diasHabiles(h.diaD, hoy, feriados),
    semaforo:
      estado === "cancelado" || estado === "operativo" ? null : nVencidas ? "crit" : nPorVencer ? "warn" : "ok",
    fechaOperativo,
    diasAOperativo,
  };
  return {
    id: h.id,
    tecnico: { ...h.tecnico, tallas: { ...h.tecnico.tallas } },
    proyectoId: h.proyectoId,
    grupoId: h.grupoId,
    diaD: h.diaD,
    preAviso: h.preAviso,
    cancelado: h.cancelado,
    ...(h.motivoCancelacion ? { motivoCancelacion: h.motivoCancelacion } : {}),
    estado,
    tareas,
    resumen,
  };
}

/** Texto de la columna del técnico en la matriz (diaTxt del prototipo). */
export function textoDia(i: Ingreso): string {
  if (i.estado === "operativo") return `Operativo en ${fmtRel(i.resumen.diasAOperativo ?? 0)}`;
  if (i.estado === "cancelado") return "—";
  return i.resumen.dia < 0 ? `Ingresa en ${-i.resumen.dia} d` : `Día ${fmtRel(i.resumen.dia)}`;
}

