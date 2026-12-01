/**
 * Frentes de equipamiento por técnico: Suite, EPP y herramientas. Cada uno tiene su propio ciclo.
 *
 * Solicitar Suite, tener correo, registrar el alta en sistema y confirmar Suite son hitos distintos.
 * Suite confirmada habilita asignar/importar materiales, pero no es necesaria para consultar o
 * preparar la dotación. Herramientas también requiere EPP completo y CAEM práctico aprobado.
 */
import { TAREA_POR_ID } from "./constantes";
import type { IngresoHechos } from "./reglasIngreso";
import type { LineaSolicitud, MotivoBloqueo, TareaDefId, TipoSolicitud } from "./types";

type IngresoTareas = Pick<IngresoHechos, "tareas">;

const TEXTO_TAREA: Partial<Record<TareaDefId, string>> = {
  cuenta: "Falta el correo de TI",
  epp: "Falta la entrega completa de EPP",
  caemPr: "Falta el CAEM práctico aprobado",
};

export const TEXTO_SOLICITUD_SUITE_FALTA = "Falta registrar la solicitud de Suite";
const TEXTO_ALTA_SISTEMA_FALTA = "Falta registrar el alta en sistema";
const TEXTO_SUITE_CONFIRMADA_FALTA = "Falta confirmar la cuenta de Traza Suite";

export function suiteConfirmada(ingreso: IngresoTareas | undefined): boolean {
  return Boolean(ingreso?.tareas.suite.cerradaEl);
}

/** Suite histórica cerrada acredita el requisito sin inventar una fecha de alta. */
export function altaSistemaRegistrada(ingreso: IngresoTareas | undefined): boolean {
  return Boolean(ingreso?.tareas.cuenta.altaSistemaEl) || suiteConfirmada(ingreso);
}

/** ¿Se registró la solicitud de Suite del técnico? (una cuenta ya creada implica que se solicitó). */
export function solicitudSuiteRegistrada(ingreso: IngresoTareas | undefined): boolean {
  return Boolean(ingreso?.tareas.suite.solicitadaEl) || suiteConfirmada(ingreso);
}

function motivoTarea(id: TareaDefId): MotivoBloqueo {
  return { tipo: "tarea", tareaDefId: id, texto: TEXTO_TAREA[id] ?? `Falta cerrar: ${TAREA_POR_ID[id].nombre}` };
}

/**
 * Motivos que impiden confirmar Suite o asignar/entregar materiales. Vacío = habilitado.
 * No considera si la línea ya se entregó (eso lo decide quien llama).
 */
export function motivosBloqueo(tipo: TipoSolicitud, ingreso: IngresoTareas | undefined): MotivoBloqueo[] {
  if (!ingreso) return [];
  const motivos: MotivoBloqueo[] = [];
  const def = TAREA_POR_ID[tipo === "epp" ? "epp" : tipo === "suite" ? "suite" : "herr"];
  for (const d of def.deps) if (!ingreso.tareas[d].cerradaEl) motivos.push(motivoTarea(d));
  if (tipo === "suite") {
    if (!solicitudSuiteRegistrada(ingreso)) motivos.push({ tipo: "solicitud_suite", texto: TEXTO_SOLICITUD_SUITE_FALTA });
    if (!altaSistemaRegistrada(ingreso)) motivos.push({ tipo: "alta_sistema", texto: TEXTO_ALTA_SISTEMA_FALTA });
  } else if (!suiteConfirmada(ingreso)) {
    motivos.unshift({ tipo: "suite_confirmada", texto: TEXTO_SUITE_CONFIRMADA_FALTA });
  }
  return motivos;
}

/** Tareas (no hitos) entre los motivos: es lo que se mantiene en `LineaSolicitud.bloqueadaPor`. */
export function tareasBloqueantes(motivos: readonly MotivoBloqueo[]): TareaDefId[] {
  return motivos.flatMap((m) => (m.tipo === "tarea" && m.tareaDefId ? [m.tareaDefId] : []));
}

export function textoBloqueos(motivos: readonly MotivoBloqueo[]): string {
  return motivos.map((m) => m.texto).join(" · ");
}

export function lineaHabilitada(l: LineaSolicitud): boolean {
  return (l.bloqueos?.length ?? l.bloqueadaPor.length) === 0;
}

export function textoFrente(l: LineaSolicitud): string {
  if (l.estado === "anulada") return "Anulado";
  if (l.estado === "entregada") return l.tareaDefId === "suite" ? "Cuenta confirmada" : "Entrega completa";
  const motivos = l.bloqueos ?? l.bloqueadaPor.map(motivoTarea);
  const suite = l.tareaDefId === "suite" && !motivos.some((m) => m.tipo === "solicitud_suite") ? "Solicitud Suite registrada · " : "";
  const parcial = l.entregaParcialEl ? "Entrega parcial · " : "";
  if (motivos.length) return `${suite}${parcial}Bloqueado · ${textoBloqueos(motivos)}`;
  return `${parcial}${l.tareaDefId === "suite" ? "Pendiente de confirmar cuenta Suite" : "Pendiente de entrega completa"}`;
}
