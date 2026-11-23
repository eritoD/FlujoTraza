/**
 * Reglas de Capacitación (PLAN-V2.md, paquete B): semanas hábiles para la agenda, asistencia vigente,
 * bloqueos del CAEM práctico y métricas de Capacitación. Lógica pura sobre ingresos y sesiones derivados.
 */
import {
  CURSOS,
  CURSO_IDS,
  ESTADOS_ASISTENCIA_VIGENTES,
  TAREA_POR_ID,
  UMBRAL_POR_VENCER,
} from "./constantes";
import { diaSemana, diasHabiles, fmt, maxFecha, pct, sumarDias } from "./fechas";
import { nivel } from "./metricas";
import type {
  AreaId,
  AsistenciaCurso,
  CursoId,
  EstadoAsistencia,
  EstadoTarea,
  GrupoId,
  ISODate,
  Ingreso,
  IngresoId,
  LineaId,
  Nivel,
  ProyectoId,
  SesionCurso,
  SolicitudId,
  TareaDefId,
} from "./types";

export function esCursoId(id: string): id is CursoId {
  return (CURSO_IDS as string[]).includes(id);
}

/* ------------------------------------------------------------------ */
/* Semanas hábiles                                                     */
/* ------------------------------------------------------------------ */

export interface SemanaHabil {
  /** Lunes. */
  inicio: ISODate;
  /** Viernes. */
  fin: ISODate;
  /** Lunes a viernes. */
  dias: ISODate[];
  /** "9–13 nov" o "30 nov – 4 dic". */
  etiqueta: string;
}

/**
 * Semana hábil (lunes a viernes) que contiene la fecha. Sábado y domingo pertenecen a la semana
 * siguiente (lo próximo hábil).
 */
export function semanaDe(fecha: ISODate): SemanaHabil {
  const d = diaSemana(fecha);
  const inicio = d === 0 ? sumarDias(fecha, 1) : d === 6 ? sumarDias(fecha, 2) : sumarDias(fecha, 1 - d);
  const dias = [0, 1, 2, 3, 4].map((k) => sumarDias(inicio, k));
  const fin = dias[4];
  const [, mi, di] = inicio.split("-").map(Number);
  const [, mf] = fin.split("-").map(Number);
  const etiqueta = mi === mf ? `${di}–${fmt(fin)}` : `${fmt(inicio)} – ${fmt(fin)}`;
  return { inicio, fin, dias, etiqueta };
}

/** Semana desplazada n semanas (negativo = hacia atrás). */
export function sumarSemanas(semana: SemanaHabil | ISODate, n: number): SemanaHabil {
  const base = typeof semana === "string" ? semanaDe(semana).inicio : semana.inicio;
  return semanaDe(sumarDias(base, 7 * n));
}

/** Orden de agenda: fecha, hora de inicio y orden de curso (D+1 … D+4). */
export function compararSesiones(a: SesionCurso, b: SesionCurso): number {
  return (
    a.fecha.localeCompare(b.fecha) ||
    a.horaInicio.localeCompare(b.horaInicio) ||
    CURSO_IDS.indexOf(a.cursoId) - CURSO_IDS.indexOf(b.cursoId) ||
    a.id.localeCompare(b.id)
  );
}

/** Sesiones agrupadas por semana hábil, en orden cronológico (solo semanas con sesiones). */
export function agruparPorSemana(sesiones: readonly SesionCurso[]): { semana: SemanaHabil; sesiones: SesionCurso[] }[] {
  const m = new Map<ISODate, { semana: SemanaHabil; sesiones: SesionCurso[] }>();
  for (const s of [...sesiones].sort(compararSesiones)) {
    const semana = semanaDe(s.fecha);
    const g = m.get(semana.inicio) ?? { semana, sesiones: [] };
    g.sesiones.push(s);
    m.set(semana.inicio, g);
  }
  return [...m.values()].sort((a, b) => a.semana.inicio.localeCompare(b.semana.inicio));
}

/* ------------------------------------------------------------------ */
/* Sesiones y asistencia                                               */
/* ------------------------------------------------------------------ */

export function esVigente(e: EstadoAsistencia): boolean {
  return ESTADOS_ASISTENCIA_VIGENTES.includes(e);
}

export interface ResumenSesion {
  /** Técnicos que ocupan cupo (todo salvo "reprogramado"). */
  ocupados: number;
  cupoLibre: number;
  porEstado: Record<EstadoAsistencia, number>;
  /** La fecha de la sesión ya llegó (fecha ≤ hoy): se puede registrar asistencia. */
  realizada: boolean;
  /** Realizada y con técnicos aún "inscrito" (falta registrar). */
  sinRegistrar: number;
}

export function resumenSesion(s: SesionCurso, hoy: ISODate): ResumenSesion {
  const porEstado: Record<EstadoAsistencia, number> = {
    inscrito: 0, asistio: 0, aprobado: 0, reprobado: 0, ausente: 0, reprogramado: 0,
  };
  for (const a of s.inscritos) porEstado[a.estado]++;
  const ocupados = s.inscritos.length - porEstado.reprogramado;
  const realizada = s.fecha <= hoy;
  return {
    ocupados,
    cupoLibre: Math.max(0, s.cupo - ocupados),
    porEstado,
    realizada,
    sinRegistrar: realizada ? porEstado.inscrito : 0,
  };
}

export interface AsistenciaEnSesion {
  sesion: SesionCurso;
  asistencia: AsistenciaCurso;
}

/** Todas las asistencias de un técnico a un curso, de la sesión más antigua a la más reciente. */
export function historialCurso(sesiones: readonly SesionCurso[], ingresoId: IngresoId, cursoId: CursoId): AsistenciaEnSesion[] {
  const r: AsistenciaEnSesion[] = [];
  for (const sesion of sesiones) {
    if (sesion.cursoId !== cursoId) continue;
    const asistencia = sesion.inscritos.find((a) => a.ingresoId === ingresoId);
    if (asistencia) r.push({ sesion, asistencia });
  }
  return r.sort((a, b) => compararSesiones(a.sesion, b.sesion));
}

/** Asistencia vigente (inscrito, asistió o aprobado) de un técnico a un curso; null si debe reprogramarse o no tiene. */
export function asistenciaVigente(sesiones: readonly SesionCurso[], ingresoId: IngresoId, cursoId: CursoId): AsistenciaEnSesion | null {
  return historialCurso(sesiones, ingresoId, cursoId).find((x) => esVigente(x.asistencia.estado)) ?? null;
}

/* ------------------------------------------------------------------ */
/* Bloqueos del CAEM práctico                                          */
/* ------------------------------------------------------------------ */

export interface CausaBloqueoCaem {
  /** "epp" (Logística) o "caemOn" (Capacitación). */
  tareaDefId: Extract<TareaDefId, "epp" | "caemOn">;
  areaId: AreaId;
  plazo: ISODate;
  estado: EstadoTarea;
  /** Días hábiles de atraso de la tarea que bloquea (0 si aún está en plazo). */
  atraso: number;
  /** Solo EPP: solicitud y línea de Logística asociadas. */
  solicitudId?: SolicitudId;
  lineaId?: LineaId;
}

export interface BloqueoCaem {
  ingresoId: IngresoId;
  tecnico: string;
  proyectoId: ProyectoId;
  grupoId: GrupoId;
  diaD: ISODate;
  /** Plazo del CAEM práctico (D+4). */
  plazoCaem: ISODate;
  /** Días hábiles desde hoy hasta el CAEM práctico. Negativo = ya debió hacerse. */
  diasParaCaem: number;
  /** Atraso del CAEM práctico atribuible al bloqueo (0 si aún no vence). */
  atrasoCaem: number;
  /** crit = CAEM hoy, mañana o atrasado · warn = en 2 o 3 días hábiles · ok = con margen. */
  nivel: Exclude<Nivel, "neutral">;
  causas: CausaBloqueoCaem[];
}

/**
 * Técnicos vigentes que no pueden hacer el CAEM práctico y por qué: falta EPP (Logística) y/o falta
 * CAEM online (Capacitación). Del más urgente al menos urgente.
 */
export function bloqueosCaemPractico(ingresos: readonly Ingreso[], hoy: ISODate, feriados: readonly ISODate[] = []): BloqueoCaem[] {
  const r: BloqueoCaem[] = [];
  for (const i of ingresos) {
    if (i.cancelado) continue;
    const caem = i.tareas.caemPr;
    if (caem.cerradaEl || !caem.bloqueadaPor.length) continue;
    const causas: CausaBloqueoCaem[] = (["epp", "caemOn"] as const)
      .filter((id) => caem.bloqueadaPor.includes(id))
      .map((id) => {
        const t = i.tareas[id];
        return {
          tareaDefId: id,
          areaId: TAREA_POR_ID[id].areaId,
          plazo: t.plazo,
          estado: t.estado,
          atraso: t.atraso,
          ...(t.solicitudId ? { solicitudId: t.solicitudId } : {}),
          ...(t.lineaId ? { lineaId: t.lineaId } : {}),
        };
      });
    const diasParaCaem = diasHabiles(hoy, caem.plazo, feriados);
    r.push({
      ingresoId: i.id,
      tecnico: i.tecnico.nombre,
      proyectoId: i.proyectoId,
      grupoId: i.grupoId,
      diaD: i.diaD,
      plazoCaem: caem.plazo,
      diasParaCaem,
      atrasoCaem: caem.atraso,
      nivel: diasParaCaem <= UMBRAL_POR_VENCER ? "crit" : diasParaCaem <= 3 ? "warn" : "ok",
      causas,
    });
  }
  return r.sort((a, b) => a.diasParaCaem - b.diasParaCaem || a.tecnico.localeCompare(b.tecnico, "es"));
}

/* ------------------------------------------------------------------ */
/* Métricas                                                            */
/* ------------------------------------------------------------------ */

export interface MetricasCurso {
  cursoId: CursoId;
  nombre: string;
  /** Plazo ≤ hoy, no anuladas y no bloqueadas (mismo criterio que el cumplimiento por área). */
  exigibles: number;
  aTiempo: number;
  tarde: number;
  vencidas: number;
  /** Con plazo cumplido pero bloqueadas por otra área (no se imputan a Capacitación). */
  bloqueadas: number;
  pct: number | null;
  nivel: Nivel;
  reprogramaciones: number;
  ausencias: number;
  reprobaciones: number;
}

export interface MetricasCapacitacion {
  porCurso: MetricasCurso[];
  /** Total de los cuatro cursos. */
  cursos: { aTiempo: number; exigibles: number; pct: number | null; nivel: Nivel };
  reprogramaciones: number;
  ausencias: number;
  reprobaciones: number;
  /** Días hábiles desde el Día D hasta cerrar Fácil y CAEM práctico (fin de inducción). */
  induccion: {
    terminados: number;
    promedioDias: number | null;
    /** Meta: D+4 (plazo del CAEM práctico). */
    meta: number;
    dentroDeMeta: number;
    pct: number | null;
  };
  /** Sobre sesiones ya realizadas (fecha ≤ hoy). */
  asistencia: {
    /** Con resultado registrado: asistió, aprobado, reprobado o ausente. */
    registradas: number;
    presentes: number;
    ausentes: number;
    /** Siguen "inscrito" en una sesión ya realizada. */
    sinRegistrar: number;
    /** presentes / registradas. */
    pct: number | null;
  };
}

/** Métricas de Capacitación. Ignora ingresos cancelados (y sus asistencias). */
export function metricasCapacitacion(
  ingresos: readonly Ingreso[],
  sesiones: readonly SesionCurso[],
  hoy: ISODate,
  feriados: readonly ISODate[] = [],
): MetricasCapacitacion {
  const vigentes = ingresos.filter((i) => !i.cancelado);
  const ids = new Set(vigentes.map((i) => i.id));
  const asist = sesiones.flatMap((s) => s.inscritos.filter((a) => ids.has(a.ingresoId)).map((a) => ({ s, a })));

  const porCurso: MetricasCurso[] = CURSOS.map((c) => {
    let exigibles = 0, aTiempo = 0, tarde = 0, vencidas = 0, bloqueadas = 0;
    for (const i of vigentes) {
      const k = i.tareas[c.id];
      if (!(k.plazo <= hoy) || k.estado === "anulada") continue;
      if (k.estado === "bloqueada") {
        bloqueadas++;
        continue;
      }
      exigibles++;
      if (k.estado === "ok") aTiempo++;
      if (k.estado === "tarde") tarde++;
      if (k.estado === "vencida") vencidas++;
    }
    const delCurso = asist.filter((x) => x.s.cursoId === c.id);
    const p = pct(aTiempo, exigibles);
    return {
      cursoId: c.id,
      nombre: c.nombre,
      exigibles,
      aTiempo,
      tarde,
      vencidas,
      bloqueadas,
      pct: p,
      nivel: nivel(p),
      reprogramaciones: delCurso.filter((x) => x.a.estado === "reprogramado").length,
      ausencias: delCurso.filter((x) => x.a.estado === "ausente").length,
      reprobaciones: delCurso.filter((x) => x.a.estado === "reprobado").length,
    };
  });

  const totA = porCurso.reduce((s, c) => s + c.aTiempo, 0);
  const totE = porCurso.reduce((s, c) => s + c.exigibles, 0);
  const pTot = pct(totA, totE);

  const meta = TAREA_POR_ID.caemPr.offset;
  const dias = vigentes
    .filter((i) => i.tareas.facil.cerradaEl && i.tareas.caemPr.cerradaEl)
    .map((i) => diasHabiles(i.diaD, maxFecha(i.tareas.facil.cerradaEl, i.tareas.caemPr.cerradaEl) as ISODate, feriados));
  const dentro = dias.filter((d) => d <= meta).length;

  const realizadas = asist.filter((x) => x.s.fecha <= hoy);
  const presentes = realizadas.filter((x) => ["asistio", "aprobado", "reprobado"].includes(x.a.estado)).length;
  const ausentes = realizadas.filter((x) => x.a.estado === "ausente").length;

  return {
    porCurso,
    cursos: { aTiempo: totA, exigibles: totE, pct: pTot, nivel: nivel(pTot) },
    reprogramaciones: porCurso.reduce((s, c) => s + c.reprogramaciones, 0),
    ausencias: porCurso.reduce((s, c) => s + c.ausencias, 0),
    reprobaciones: porCurso.reduce((s, c) => s + c.reprobaciones, 0),
    induccion: {
      terminados: dias.length,
      promedioDias: dias.length ? dias.reduce((s, d) => s + d, 0) / dias.length : null,
      meta,
      dentroDeMeta: dentro,
      pct: pct(dentro, dias.length),
    },
    asistencia: {
      registradas: presentes + ausentes,
      presentes,
      ausentes,
      sinRegistrar: realizadas.filter((x) => x.a.estado === "inscrito").length,
      pct: pct(presentes, presentes + ausentes),
    },
  };
}
