/**
 * Ayudas puras de la vista de Capacitación (paquete K): semana de la URL, filas de asistencia de una
 * sesión, candidatos a aprobación masiva, destinos de reprogramación, validación de formularios,
 * mensajes de error y distribución de días de inducción. Sin React: se prueban en __tests__/apoyo.test.ts.
 */
import {
  asistenciaVigente,
  compararSesiones,
  resumenSesion,
  semanaDe,
  type AsistenciaEnSesion,
  type SemanaHabil,
} from "@/domain/capacitacion";
import { AREA_POR_ID, CURSO_POR_ID, TAREA_POR_ID } from "@/domain/constantes";
import { diaSemana, diasHabiles, esHabil, fmt, maxFecha, sumarDias } from "@/domain/fechas";
import type {
  AsistenciaCurso,
  CursoId,
  EstadoAsistencia,
  GrupoId,
  ISODate,
  Ingreso,
  IngresoId,
  SesionCurso,
  TareaDefId,
} from "@/domain/types";
import { ApiError } from "@/services/api";

/* ------------------------------------------------------------------ */
/* Presentación de cursos                                              */
/* ------------------------------------------------------------------ */

/**
 * Color por curso (tokens del tema, ≥ 3:1 sobre la superficie en ambos temas). Se eligió índigo, teal, acero
 * y la rampa profunda (--st6) en vez de --graf-3/--graf-4 porque estos dos se confunden con --graf-1 y entre sí
 * (validador de paletas: ΔE 8,5). El color nunca va solo: cada bloque lleva el nombre corto del curso y el
 * curso en línea usa un anillo en vez de relleno.
 */
export const COLOR_CURSO: Record<CursoId, string> = {
  achs: "var(--graf-1)",
  caemOn: "var(--teal)",
  facil: "var(--graf-4)",
  caemPr: "var(--st6)",
};

/** "Sin EPP", "Sin CAEM online": texto corto de una dependencia que bloquea. */
export function textoFalta(t: TareaDefId): string {
  if (t === "epp") return "Sin EPP";
  return `Sin ${TAREA_POR_ID[t].nombre}`;
}

/** "EPP por talla (Logística) y CAEM online (Capacitación)". */
export function textoEspera(bloqueadaPor: readonly TareaDefId[]): string {
  return bloqueadaPor
    .map((t) => `${TAREA_POR_ID[t].nombre} (${AREA_POR_ID[TAREA_POR_ID[t].areaId].nombre})`)
    .join(" y ");
}

/** "hoy", "mañana", "en 3 días hábiles", "atrasado 2 días hábiles". */
export function textoDiasPara(n: number): string {
  if (n === 0) return "hoy";
  if (n === 1) return "mañana";
  if (n > 1) return `en ${n} días hábiles`;
  return `atrasado ${-n} ${-n === 1 ? "día hábil" : "días hábiles"}`;
}

/* ------------------------------------------------------------------ */
/* Agenda                                                              */
/* ------------------------------------------------------------------ */

const ES_ISO = /^\d{4}-\d{2}-\d{2}$/;

export function esFechaISO(s: string | null | undefined): s is ISODate {
  if (!s || !ES_ISO.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const f = new Date(Date.UTC(y, m - 1, d));
  return f.getUTCFullYear() === y && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}

/** Semana del parámetro ?semana= (cualquier fecha de la semana); si falta o no es válida, la de la fecha de corte. */
export function leerSemana(param: string | null, hoy: ISODate): SemanaHabil {
  return semanaDe(esFechaISO(param) ? param : hoy);
}

export interface FiltroAgenda {
  cursoId?: CursoId | "";
  grupoId?: GrupoId | "";
}

export function filtrarSesiones(sesiones: readonly SesionCurso[], f: FiltroAgenda): SesionCurso[] {
  return sesiones
    .filter((s) => (!f.cursoId || s.cursoId === f.cursoId) && (!f.grupoId || s.grupoId === f.grupoId))
    .sort(compararSesiones);
}

/** Sesiones de cada día hábil de la semana, en orden de agenda. */
export function sesionesPorDia(sesiones: readonly SesionCurso[], semana: SemanaHabil): Map<ISODate, SesionCurso[]> {
  const m = new Map<ISODate, SesionCurso[]>(semana.dias.map((d) => [d, []]));
  for (const s of [...sesiones].sort(compararSesiones)) m.get(s.fecha)?.push(s);
  return m;
}

/** Sesiones ya realizadas con técnicos aún "inscrito" (falta registrar), de la más antigua a la más reciente. */
export function pendientesDeRegistro(sesiones: readonly SesionCurso[], hoy: ISODate): { sesion: SesionCurso; sinRegistrar: number }[] {
  return sesiones
    .map((sesion) => ({ sesion, sinRegistrar: resumenSesion(sesion, hoy).sinRegistrar }))
    .filter((x) => x.sinRegistrar > 0)
    .sort((a, b) => compararSesiones(a.sesion, b.sesion));
}

/** Inscritos vigentes de la sesión cuyo curso está bloqueado por otra tarea (p. ej. CAEM práctico sin EPP). */
export function inscritosBloqueados(sesion: SesionCurso, ingresosPorId: ReadonlyMap<IngresoId, Ingreso>): number {
  let n = 0;
  for (const a of sesion.inscritos) {
    if (a.estado !== "inscrito" && a.estado !== "asistio") continue;
    const i = ingresosPorId.get(a.ingresoId);
    if (i && i.tareas[sesion.cursoId].bloqueadaPor.length) n++;
  }
  return n;
}

/* ------------------------------------------------------------------ */
/* Detalle de sesión                                                   */
/* ------------------------------------------------------------------ */

export interface FilaAsistencia {
  asistencia: AsistenciaCurso;
  ingreso: Ingreso | undefined;
  nombre: string;
  /** Dependencias sin cerrar del curso (solo CAEM práctico: EPP y CAEM online). */
  bloqueadaPor: TareaDefId[];
  /** Fecha de cierre de la tarea del curso (si ya lo aprobó, aquí o en otra sesión). */
  cursoCerradoEl: ISODate | null;
  /** Inscripción vigente en otra sesión del mismo curso (tras reprogramar). */
  vigenteEnOtra: AsistenciaEnSesion | null;
  /** Ausente o reprobado sin otra inscripción vigente ni curso aprobado. */
  debeReprogramar: boolean;
  /** Se puede registrar un resultado (sesión realizada, inscripción no reprogramada). */
  puedeRegistrar: boolean;
  /** Se puede mover a otra sesión (curso no aprobado y la vigente no está en otra sesión). */
  puedeReprogramar: boolean;
}

export function filasSesion(
  sesion: SesionCurso,
  ingresosPorId: ReadonlyMap<IngresoId, Ingreso>,
  sesiones: readonly SesionCurso[],
  hoy: ISODate,
): FilaAsistencia[] {
  const realizada = sesion.fecha <= hoy;
  return sesion.inscritos
    .map((asistencia): FilaAsistencia => {
      const ingreso = ingresosPorId.get(asistencia.ingresoId);
      const tarea = ingreso?.tareas[sesion.cursoId];
      const cursoCerradoEl = tarea?.cerradaEl ?? null;
      const vigente = asistenciaVigente(sesiones, asistencia.ingresoId, sesion.cursoId);
      const vigenteEnOtra = vigente && vigente.sesion.id !== sesion.id ? vigente : null;
      const historial = asistencia.estado === "ausente" || asistencia.estado === "reprobado";
      return {
        asistencia,
        ingreso,
        nombre: ingreso?.tecnico.nombre ?? asistencia.ingresoId,
        bloqueadaPor: tarea?.bloqueadaPor ?? [],
        cursoCerradoEl,
        vigenteEnOtra,
        debeReprogramar: historial && !vigenteEnOtra && !cursoCerradoEl,
        puedeRegistrar: realizada && asistencia.estado !== "reprogramado" && !vigenteEnOtra,
        puedeReprogramar: asistencia.estado !== "reprogramado" && asistencia.estado !== "aprobado" && !cursoCerradoEl && !vigenteEnOtra,
      };
    })
    .sort((a, b) => prioridadFila(a) - prioridadFila(b) || a.nombre.localeCompare(b.nombre, "es"));
}

/** Orden de la lista: primero lo que requiere acción (sin resultado, por reprogramar), al final lo reprogramado. */
function prioridadFila(f: FilaAsistencia): number {
  const e = f.asistencia.estado;
  if (e === "reprogramado" || f.vigenteEnOtra) return 4;
  if (e === "inscrito" || e === "asistio") return f.bloqueadaPor.length ? 0 : 0.5;
  if (f.debeReprogramar) return 1;
  if (e === "aprobado") return 3;
  return 2;
}

export interface CandidatosAprobacion {
  aprobables: FilaAsistencia[];
  /** Pendientes que no se incluyen, con la razón. */
  excluidos: { fila: FilaAsistencia; razon: string }[];
}

/** Para "Aprobar a todos": inscritos o asistió, sin bloqueo. Los bloqueados quedan fuera con su razón. */
export function candidatosAprobacion(filas: readonly FilaAsistencia[]): CandidatosAprobacion {
  const aprobables: FilaAsistencia[] = [];
  const excluidos: { fila: FilaAsistencia; razon: string }[] = [];
  for (const f of filas) {
    if (!f.puedeRegistrar) continue;
    if (f.asistencia.estado !== "inscrito" && f.asistencia.estado !== "asistio") continue;
    if (f.bloqueadaPor.length) excluidos.push({ fila: f, razon: `falta ${textoEspera(f.bloqueadaPor)}` });
    else aprobables.push(f);
  }
  return { aprobables, excluidos };
}

/* ------------------------------------------------------------------ */
/* Formularios                                                         */
/* ------------------------------------------------------------------ */

/** Estados que se registran desde el diálogo, en el orden en que se ofrecen. */
export const ESTADOS_REGISTRO: Exclude<EstadoAsistencia, "reprogramado">[] = ["aprobado", "reprobado", "ausente", "asistio", "inscrito"];

export const AYUDA_ESTADO: Record<Exclude<EstadoAsistencia, "reprogramado">, string> = {
  aprobado: "Cierra la tarea del curso con la fecha de la sesión.",
  reprobado: "Queda en el historial; hay que reprogramarlo.",
  ausente: "Queda en el historial; hay que reprogramarlo.",
  asistio: "Asistió y falta el resultado (no cierra la tarea).",
  inscrito: "Deshace el resultado anterior.",
};

/** "6,5" o "6.5" → 6,5. Vacío → null. "invalida" si no es un número entre 1,0 y 7,0. */
export function leerNota(texto: string): number | null | "invalida" {
  const t = texto.trim().replace(",", ".");
  if (!t) return null;
  if (!/^\d(\.\d)?$/.test(t)) return "invalida";
  const n = Number(t);
  return n >= 1 && n <= 7 ? n : "invalida";
}

export interface DatosRegistro {
  estado: Exclude<EstadoAsistencia, "reprogramado">;
  nota: string;
  motivo: string;
}

export type ErroresForm = Partial<Record<string, string>>;

/** Motivo obligatorio en ausente y reprobado; nota solo en aprobado/reprobado, entre 1,0 y 7,0. */
export function validarRegistro(d: DatosRegistro): ErroresForm {
  const e: ErroresForm = {};
  const nota = leerNota(d.nota);
  if ((d.estado === "aprobado" || d.estado === "reprobado") && nota === "invalida") e.nota = "La nota va de 1,0 a 7,0 (un decimal).";
  if ((d.estado === "ausente" || d.estado === "reprobado") && !d.motivo.trim()) {
    e.motivo = d.estado === "ausente" ? "Indica por qué no asistió." : "Indica el motivo de la reprobación.";
  }
  return e;
}

/** Primer día hábil desde la fecha dada (incluida). */
export function siguienteHabil(f: ISODate, feriados: readonly ISODate[] = []): ISODate {
  let d = f;
  while (!esHabil(d, feriados)) d = sumarDias(d, 1);
  return d;
}

/** Fecha más temprana para reprogramar: hábil, ≥ hoy y ≥ Día D. */
export function fechaMinimaReprogramacion(diaD: ISODate, hoy: ISODate, feriados: readonly ISODate[] = []): ISODate {
  return siguienteHabil(maxFecha(diaD, hoy) as ISODate, feriados);
}

export interface DestinoReprogramacion {
  sesion: SesionCurso;
  cupoLibre: number;
}

/** Sesiones del mismo curso a las que se puede mover: fecha ≥ hoy y ≥ Día D, sin inscripción vigente del técnico. */
export function destinosReprogramacion(
  sesiones: readonly SesionCurso[],
  o: { cursoId: CursoId; ingresoId: IngresoId; diaD: ISODate; hoy: ISODate },
): DestinoReprogramacion[] {
  const desde = maxFecha(o.diaD, o.hoy) as ISODate;
  return sesiones
    .filter((s) => s.cursoId === o.cursoId && s.fecha >= desde)
    .filter((s) => {
      const a = s.inscritos.find((x) => x.ingresoId === o.ingresoId);
      return !a || (a.estado !== "inscrito" && a.estado !== "asistio" && a.estado !== "aprobado");
    })
    .map((sesion) => ({ sesion, cupoLibre: resumenSesion(sesion, o.hoy).cupoLibre }))
    .sort((a, b) => compararSesiones(a.sesion, b.sesion));
}

export interface DatosReprogramacion {
  modo: "sesion" | "fecha";
  sesionDestinoId: string;
  nuevaFecha: string;
  motivo: string;
}

export function validarReprogramacion(
  d: DatosReprogramacion,
  o: { minima: ISODate; feriados?: readonly ISODate[]; destinos: readonly DestinoReprogramacion[] },
): ErroresForm {
  const e: ErroresForm = {};
  if (d.modo === "sesion") {
    const dest = o.destinos.find((x) => x.sesion.id === d.sesionDestinoId);
    if (!dest) e.destino = "Elige una sesión.";
    else if (dest.cupoLibre <= 0) e.destino = "Esa sesión no tiene cupo.";
  } else if (!esFechaISO(d.nuevaFecha)) {
    e.nuevaFecha = "Indica la fecha.";
  } else if (!esHabil(d.nuevaFecha, o.feriados ?? [])) {
    e.nuevaFecha = diaSemana(d.nuevaFecha) % 6 === 0 ? "Elige un día de lunes a viernes." : "Ese día es feriado.";
  } else if (d.nuevaFecha < o.minima) {
    e.nuevaFecha = `La fecha más temprana posible es el ${fmt(o.minima)}.`;
  }
  if (!d.motivo.trim()) e.motivo = "Indica el motivo de la reprogramación.";
  return e;
}

/** Motivos frecuentes que se ofrecen como atajo en el diálogo de reprogramación. */
export const MOTIVOS_FRECUENTES = [
  "Sin EPP entregado a la fecha del curso",
  "No asistió a la sesión",
  "Reprobó el curso",
  "Licencia médica",
  "Cambio de Día D",
];

/* ------------------------------------------------------------------ */
/* Errores                                                             */
/* ------------------------------------------------------------------ */

/** Frase clara para un error de una acción de Capacitación. */
export function mensajeCapacitacion(e: unknown): string {
  if (e instanceof ApiError) {
    switch (e.codigo) {
      case "tarea_bloqueada": {
        const por = (e.detalle?.bloqueadaPor as TareaDefId[] | undefined) ?? [];
        const areas = [...new Set(por.map((t) => AREA_POR_ID[TAREA_POR_ID[t].areaId].nombre))];
        const espera = areas.length ? ` Responsable: ${areas.join(" y ")}.` : "";
        const logistica = por.includes("epp")
          ? " Cuando Logística entregue el EPP se podrá aprobar; si no alcanza para esta sesión, reprográmalo."
          : "";
        return `${e.message}${espera}${logistica}`;
      }
      case "conflicto":
        return e.detalle && "cupo" in e.detalle
          ? `${e.message} Elige otra sesión o una fecha nueva.`
          : `${e.message} Los datos se actualizaron.`;
      case "transicion_invalida":
        return `${e.message} Los datos se actualizaron con el estado actual.`;
      case "no_encontrado":
        return `${e.message}`;
      case "red":
        return "No hay conexión con el servidor. Revisa la red e intenta de nuevo.";
      case "validacion": {
        const campos = e.detalle?.campos as Record<string, string> | undefined;
        const extra = campos ? Object.values(campos).filter((m) => m && m !== e.message) : [];
        return [e.message, ...extra].join(" ");
      }
    }
  }
  if (e instanceof Error && e.message) return e.message;
  return "Ocurrió un error inesperado. Intenta de nuevo.";
}

/** Solicitud de EPP asociada a un bloqueo (para enlazar al detalle en modo lectura). */
export function solicitudEpp(ingreso: Ingreso | undefined): string | undefined {
  return ingreso?.tareas.epp.solicitudId;
}

/* ------------------------------------------------------------------ */
/* Cumplimiento                                                        */
/* ------------------------------------------------------------------ */

/**
 * Distribución de días hábiles desde el Día D hasta cerrar Fácil y CAEM práctico (fin de inducción).
 * Misma regla que metricasCapacitacion().induccion. Devuelve [{ dias, n }] ordenado por días, sin huecos.
 */
export function distribucionInduccion(ingresos: readonly Ingreso[], feriados: readonly ISODate[] = []): { dias: number; n: number }[] {
  const dias = ingresos
    .filter((i) => !i.cancelado && i.tareas.facil.cerradaEl && i.tareas.caemPr.cerradaEl)
    .map((i) => diasHabiles(i.diaD, maxFecha(i.tareas.facil.cerradaEl, i.tareas.caemPr.cerradaEl) as ISODate, feriados));
  if (!dias.length) return [];
  const min = Math.min(...dias);
  const max = Math.max(...dias);
  const r: { dias: number; n: number }[] = [];
  for (let d = min; d <= max; d++) r.push({ dias: d, n: dias.filter((x) => x === d).length });
  return r;
}

/** Nombre corto del curso (para ejes y etiquetas). */
export function cortoCurso(id: CursoId): string {
  return CURSO_POR_ID[id].corto;
}
