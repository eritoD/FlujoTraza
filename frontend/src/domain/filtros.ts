/**
 * Filtros de la vista de jefatura (función filtered del prototipo) y texto de filtros activos.
 */
import { ESTADO_INGRESO_POR_ID, ETIQUETA_FILTRO_RIESGO, TAREAS } from "./constantes";
import type { Contexto, FiltrosJefatura, Ingreso } from "./types";

export const FILTROS_VACIOS: FiltrosJefatura = { proyectoId: "", grupoId: "", estado: "", areaId: "", q: "" };

export interface OpcionesFiltro {
  /** true para la barra de estados: muestra todos los estados aunque haya filtro de estado. */
  ignorarEstado?: boolean;
}

export function filtrarIngresos(
  ingresos: readonly Ingreso[],
  f: FiltrosJefatura,
  opciones: OpcionesFiltro = {},
): Ingreso[] {
  const q = f.q.trim().toLowerCase();
  return ingresos.filter(
    (t) =>
      (!f.proyectoId || t.proyectoId === f.proyectoId) &&
      (!f.grupoId || t.grupoId === f.grupoId) &&
      (opciones.ignorarEstado ||
        !f.estado ||
        (f.estado === "riesgo" ? t.resumen.nVencidas > 0 : t.estado === f.estado)) &&
      (!f.areaId ||
        TAREAS.some(
          (d) =>
            d.areaId === f.areaId && (t.tareas[d.id].estado === "vencida" || t.tareas[d.id].estado === "porvencer"),
        )) &&
      (!q || t.tecnico.nombre.toLowerCase().includes(q)),
  );
}

export function hayFiltros(f: FiltrosJefatura): boolean {
  return Boolean(f.proyectoId || f.grupoId || f.estado || f.areaId || f.q);
}

/** Partes del texto de filtros activos, en el orden del prototipo. */
export function partesFiltrosActivos(f: FiltrosJefatura, ctx: Contexto): string[] {
  const partes: string[] = [];
  if (f.proyectoId) partes.push(ctx.proyectos.find((p) => p.id === f.proyectoId)?.nombre ?? f.proyectoId);
  if (f.grupoId) partes.push(ctx.grupos.find((g) => g.id === f.grupoId)?.nombre ?? f.grupoId);
  if (f.estado) partes.push(f.estado === "riesgo" ? ETIQUETA_FILTRO_RIESGO : ESTADO_INGRESO_POR_ID[f.estado].nombre);
  if (f.areaId) partes.push("Pendientes de " + (ctx.areas.find((a) => a.id === f.areaId)?.nombre ?? f.areaId));
  if (f.q) partes.push(`“${f.q}”`);
  return partes;
}

/** "Filtrado por: FTTH Región Norte · Ingreso 16 nov — 3 técnicos" o "37 técnicos". */
export function textoFiltrosActivos(f: FiltrosJefatura, n: number, ctx: Contexto): string {
  const partes = partesFiltrosActivos(f, ctx);
  return (partes.length ? "Filtrado por: " + partes.join(" · ") + " — " : "") + n + " técnico" + (n === 1 ? "" : "s");
}
