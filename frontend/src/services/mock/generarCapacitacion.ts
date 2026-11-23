/**
 * Sesiones de curso de ejemplo (PLAN-V2.md, paquete B), coherentes con las tareas ya generadas.
 *
 * Usa SOLO el cuarto flujo de azar (semilla 20261115). Reglas:
 * - Una sesión por curso y grupo, en la fecha del plazo de la tarea (D+1 … D+4).
 * - Tarea cerrada en su plazo ⇒ "aprobado" en la sesión del grupo.
 * - Tarea cerrada con atraso ⇒ "reprogramado" en la sesión del grupo y "aprobado" en una sesión en la
 *   fecha de cierre (se reutiliza una del mismo curso y fecha, o se crea).
 * - Tarea abierta con sesión ya pasada ⇒ "ausente" (CAEM práctico bloqueado: por falta de EPP o de CAEM
 *   online) o, al azar, "inscrito" (asistencia sin registrar) o "ausente".
 * - Tarea abierta con sesión hoy o futura ⇒ "inscrito".
 * Los ingresos cancelados no se inscriben.
 */
import { CURSOS, CURSO_POR_ID, TAREA_POR_ID } from "@/domain/constantes";
import { fmt, sumarHabiles } from "@/domain/fechas";
import type { AsistenciaCurso, CursoId, Grupo, ISODate, Ingreso, PersonaId, SesionCurso } from "@/domain/types";
import { ENCARGADOS_MOCK, RELATOR_MOCK } from "./maestros";
import type { Azar } from "./rng";

/** Sesión con los valores por defecto del curso. */
export function sesionPorDefecto(args: {
  id: string;
  cursoId: CursoId;
  grupoId: string;
  fecha: ISODate;
  encargadoId: PersonaId;
}): SesionCurso {
  const c = CURSO_POR_ID[args.cursoId];
  return {
    id: args.id,
    cursoId: args.cursoId,
    grupoId: args.grupoId,
    fecha: args.fecha,
    horaInicio: c.horaInicio,
    horaFin: c.horaFin,
    lugar: c.lugar,
    modalidad: c.modalidad,
    ...(args.cursoId === "facil" || args.cursoId === "caemPr" ? { relatorId: RELATOR_MOCK } : {}),
    encargadoId: args.encargadoId,
    cupo: c.cupo,
    inscritos: [],
  };
}

/** Id estable: "ses-g11-9-achs"; las adicionales llevan la fecha ("ses-g11-9-caemPr-2026-11-16"). */
export function idSesion(grupoId: string, cursoId: CursoId, fecha?: ISODate, ocupados?: ReadonlySet<string>): string {
  const base = `ses-${grupoId}-${cursoId}${fecha ? `-${fecha}` : ""}`;
  if (!ocupados?.has(base)) return base;
  let n = 2;
  while (ocupados.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

function motivoAtraso(i: Ingreso, cursoId: CursoId, fecha: ISODate): string {
  if (cursoId === "caemPr") {
    const epp = i.tareas.epp.cerradaEl;
    if (!epp || epp > fecha) return "Sin EPP entregado a la fecha del curso";
    const on = i.tareas.caemOn.cerradaEl;
    if (!on || on > fecha) return "Sin CAEM online aprobado a la fecha del curso";
  }
  return "No asistió; se reprogramó";
}

function nota(azar: Azar, cursoId: CursoId): number | undefined {
  return cursoId === "caemOn" || cursoId === "caemPr" ? azar.ri(50, 70) / 10 : undefined;
}

export function generarSesiones(ingresos: readonly Ingreso[], grupos: readonly Grupo[], azar: Azar, hoy: ISODate): SesionCurso[] {
  const sesiones = new Map<string, SesionCurso>();
  const base = new Map<string, SesionCurso>(); // grupoId:cursoId → sesión del grupo

  // 1. Sesión de cada curso para cada grupo con técnicos vigentes.
  for (const g of grupos) {
    if (!ingresos.some((i) => i.grupoId === g.id && !i.cancelado)) continue;
    const encargadoId = azar.pick(ENCARGADOS_MOCK);
    for (const c of CURSOS) {
      const fecha = sumarHabiles(g.diaD, TAREA_POR_ID[c.id].offset);
      const s = sesionPorDefecto({ id: idSesion(g.id, c.id), cursoId: c.id, grupoId: g.id, fecha, encargadoId });
      sesiones.set(s.id, s);
      base.set(`${g.id}:${c.id}`, s);
    }
  }

  // 2. Asistencia de cada técnico, coherente con sus tareas.
  const adicionales: SesionCurso[] = [];
  for (const i of ingresos) {
    if (i.cancelado) continue;
    for (const c of CURSOS) {
      const s = base.get(`${i.grupoId}:${c.id}`)!;
      const t = i.tareas[c.id];
      const a: AsistenciaCurso = { ingresoId: i.id, estado: "inscrito" };
      if (t.cerradaEl) {
        const n = nota(azar, c.id);
        const aprobado: AsistenciaCurso = { ingresoId: i.id, estado: "aprobado", ...(n !== undefined ? { nota: n } : {}) };
        if (t.cerradaEl === s.fecha) {
          s.inscritos.push(aprobado);
          continue;
        }
        let destino = adicionales.find((x) => x.cursoId === c.id && x.fecha === t.cerradaEl) ??
          [...base.values()].find((x) => x.cursoId === c.id && x.fecha === t.cerradaEl);
        if (!destino) {
          destino = sesionPorDefecto({
            id: idSesion(i.grupoId, c.id, t.cerradaEl, new Set(sesiones.keys())),
            cursoId: c.id,
            grupoId: i.grupoId,
            fecha: t.cerradaEl,
            encargadoId: s.encargadoId,
          });
          sesiones.set(destino.id, destino);
          adicionales.push(destino);
        }
        s.inscritos.push({ ...a, estado: "reprogramado", motivo: `${motivoAtraso(i, c.id, s.fecha)} (al ${fmt(t.cerradaEl)})`, reprogramadaA: destino.id });
        destino.inscritos.push(aprobado);
        continue;
      }
      if (s.fecha < hoy) {
        if (c.id === "caemPr" && t.bloqueadaPor.length) {
          a.estado = "ausente";
          a.motivo = t.bloqueadaPor.includes("epp") ? "Sin EPP entregado" : "Sin CAEM online aprobado";
        } else if (azar.rnd() < 0.5) {
          a.estado = "ausente";
          a.motivo = "No se presentó";
        }
      }
      s.inscritos.push(a);
    }
  }

  // 3. El cupo nunca queda bajo lo ocupado.
  for (const s of sesiones.values()) {
    const ocupados = s.inscritos.filter((x) => x.estado !== "reprogramado").length;
    s.cupo = Math.max(s.cupo, ocupados);
  }
  return [...sesiones.values()];
}
