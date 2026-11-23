import { diasHabiles } from "@/domain/fechas";
import type { Contexto, Ingreso, LineaSolicitud, SesionCurso, Solicitud, TipoSolicitud } from "@/domain/types";

export const ESTADOS = ["pendiente", "preparando", "lista", "entregada"] as const;
export type EstadoMapa = typeof ESTADOS[number];
export const TEXTO_ESTADO: Record<EstadoMapa, string> = {
  pendiente: "Por preparar", preparando: "En preparación", lista: "Listo", entregada: "Entregado",
};
export interface Frente { solicitud: Solicitud; linea: LineaSolicitud; estado: EstadoMapa }
export interface FilaTecnico { ingreso: Ingreso; frentes: Partial<Record<TipoSolicitud, Frente>> }

export function filasTecnicos(ingresos: Ingreso[], solicitudes: Solicitud[]): FilaTecnico[] {
  const filas = new Map<string, FilaTecnico>();
  const activos = new Map(ingresos.filter(i => !i.cancelado).map(i => [i.id, i]));
  for (const solicitud of solicitudes) {
    if (solicitud.estado === "anulada") continue;
    for (const linea of solicitud.lineas) {
      const ingreso = activos.get(linea.ingresoId);
      if (!ingreso || linea.estado === "anulada") continue;
      let fila = filas.get(ingreso.id);
      if (!fila) { fila = { ingreso, frentes: {} }; filas.set(ingreso.id, fila); }
      const estado: EstadoMapa = linea.estado === "entregada" ? "entregada" : linea.estado === "lista" ? "lista"
        : solicitud.estado === "en_preparacion" || linea.items.some(i => i.estado === "reservado" || i.estado === "entregado") ? "preparando" : "pendiente";
      fila.frentes[solicitud.tipo] = { solicitud, linea, estado };
    }
  }
  return [...filas.values()].sort((a, b) => a.ingreso.diaD.localeCompare(b.ingreso.diaD) || a.ingreso.tecnico.nombre.localeCompare(b.ingreso.tecnico.nombre, "es"));
}

/** Una citación pasada sin asistencia no demuestra que el técnico haya asistido. */
export function momentoCurso(ingreso: Ingreso, sesiones: SesionCurso[], hoy: string) {
  const propias = sesiones.filter(s => s.inscritos.some(a => a.ingresoId === ingreso.id && ["inscrito", "asistio", "aprobado"].includes(a.estado)));
  const presencial = propias.filter(s => s.modalidad === "presencial").sort((a, b) => a.fecha.localeCompare(b.fecha));
  const presente = presencial.find(s => s.fecha <= hoy && s.inscritos.some(a => a.ingresoId === ingreso.id && ["asistio", "aprobado"].includes(a.estado)));
  const citadoHoy = presencial.find(s => s.fecha === hoy);
  if (presente || citadoHoy) return { tipo: "presencial", texto: presente ? "Presencial registrado" : "Presencial hoy · citado", fecha: (presente ?? citadoHoy)!.fecha };
  const online = propias.find(s => s.modalidad === "online" && s.fecha <= hoy);
  if (online) return { tipo: "online", texto: "Etapa online programada", fecha: online.fecha };
  const proxima = presencial.find(s => s.fecha > hoy);
  return { tipo: "pendiente", texto: proxima ? "Próximo presencial" : "Sin hito de cursos registrado", fecha: proxima?.fecha };
}

export function accionFrente(fila: FilaTecnico, tipo: TipoSolicitud, sesiones: SesionCurso[], hoy: string) {
  const frente = fila.frentes[tipo];
  if (!frente || frente.estado === "entregada") return null;
  if (frente.estado === "lista") return frente.linea.bloqueadaPor.length ? null : "Entregar";
  if (tipo === "suite") return fila.ingreso.tareas.cuenta.cerradaEl ? "Crear Traza Suite" : null;
  const momento = momentoCurso(fila.ingreso, sesiones, hoy);
  if (tipo === "epp" && (momento.tipo === "online" || momento.tipo === "presencial")) return "Preparar EPP";
  if (tipo === "herramientas" && momento.tipo === "presencial") return "Preparar materiales";
  return null;
}

export function tiemposReales(filas: FilaTecnico[], ctx: Contexto) {
  const frentes = filas.flatMap(f => Object.values(f.frentes));
  const entregas = frentes.filter(f => f.linea.entregadaEl && f.linea.entregadaEl <= ctx.hoy);
  const dias = entregas.map(f => diasHabiles(f.solicitud.creadaEl, f.linea.entregadaEl!, ctx.feriados));
  return { cantidad: dias.length, promedio: dias.length ? dias.reduce((a, b) => a + b, 0) / dias.length : null };
}
