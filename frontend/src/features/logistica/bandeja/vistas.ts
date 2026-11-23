/** Pestañas y filtros de la bandeja (lógica pura). */
import { TIPO_SOLICITUD } from "@/domain/constantes";
import type { Contexto, Grupo, PersonaId, Solicitud, TipoSolicitud } from "@/domain/types";
import { compararUrgencia, estaAbierta } from "@/domain/solicitudes";

export type Ver = "por-tomar" | "mias" | "en-curso" | "entregadas" | "todas";

export interface VistaDef {
  id: Ver;
  texto: string;
  vacio: string;
}

export const VISTAS: VistaDef[] = [
  { id: "por-tomar", texto: "Por tomar", vacio: "No hay solicitudes por tomar." },
  { id: "mias", texto: "Mías", vacio: "No tiene solicitudes a su nombre. Tome una desde la pestaña “Por tomar”." },
  { id: "en-curso", texto: "En curso", vacio: "No hay solicitudes en curso." },
  { id: "entregadas", texto: "Entregadas", vacio: "Todavía no hay solicitudes entregadas." },
  { id: "todas", texto: "Todas", vacio: "No hay solicitudes." },
];

export function leerVer(v: string | null): Ver {
  return VISTAS.some((x) => x.id === v) ? (v as Ver) : "por-tomar";
}

export function leerTipo(v: string | null): TipoSolicitud | "" {
  return v && v in TIPO_SOLICITUD ? (v as TipoSolicitud) : "";
}

export function enVista(s: Solicitud, ver: Ver, personaId: PersonaId): boolean {
  switch (ver) {
    case "por-tomar":
      return s.estado === "nueva";
    case "mias":
      return estaAbierta(s.estado) && s.responsableId === personaId;
    case "en-curso":
      return s.estado === "tomada" || s.estado === "en_preparacion" || s.estado === "lista";
    case "entregadas":
      return s.estado === "entregada";
    case "todas":
      return true;
  }
}

/** Una solicitud se puede tomar si está nueva y nadie la tiene. */
export function sePuedeTomar(s: Solicitud): boolean {
  return s.estado === "nueva" && !s.responsableId;
}

export interface FiltroBandeja {
  tipo: TipoSolicitud | "";
  proyectoId: string;
  grupoId: string;
  q: string;
}

/** Orden de la tabla: por urgencia (lista plana) o por grupo de ingreso (secciones por Día D). */
export type Orden = "urgencia" | "grupo";

export const ORDENES: { id: Orden; texto: string }[] = [
  { id: "urgencia", texto: "Urgencia" },
  { id: "grupo", texto: "Grupo de ingreso" },
];

export function leerOrden(v: string | null): Orden {
  return v === "grupo" ? "grupo" : "urgencia";
}

/** Grupos de ingreso ordenados por Día D (el más próximo primero). */
export function gruposOrdenados(ctx: Contexto | undefined): Grupo[] {
  return [...(ctx?.grupos ?? [])].sort((a, b) => a.diaD.localeCompare(b.diaD) || a.nombre.localeCompare(b.nombre, "es"));
}

export interface SeccionGrupo {
  grupoId: string;
  grupo: Grupo | undefined;
  solicitudes: Solicitud[];
}

/** Agrupa por grupo de ingreso (orden por Día D); dentro de cada grupo, por urgencia. */
export function agruparPorGrupo(solicitudes: Solicitud[], ctx: Contexto | undefined): SeccionGrupo[] {
  const porId = new Map<string, Solicitud[]>();
  for (const s of solicitudes) {
    const l = porId.get(s.grupoId);
    if (l) l.push(s);
    else porId.set(s.grupoId, [s]);
  }
  const grupos = new Map((ctx?.grupos ?? []).map((g) => [g.id as string, g]));
  return [...porId.entries()]
    .map(([grupoId, lista]) => ({ grupoId, grupo: grupos.get(grupoId), solicitudes: [...lista].sort(compararUrgencia) }))
    .sort((a, b) => {
      // Grupos desconocidos al final.
      if (!a.grupo || !b.grupo) return Number(!a.grupo) - Number(!b.grupo) || a.grupoId.localeCompare(b.grupoId);
      return a.grupo.diaD.localeCompare(b.grupo.diaD) || a.grupo.nombre.localeCompare(b.grupo.nombre, "es");
    });
}

/** Filtros de tipo, proyecto, grupo de ingreso y búsqueda (folio, proyecto, jefatura, grupo o técnico). */
export function pasaFiltro(s: Solicitud, f: FiltroBandeja, ctx: Contexto | undefined): boolean {
  if (f.tipo && s.tipo !== f.tipo) return false;
  if (f.proyectoId && s.proyectoId !== f.proyectoId) return false;
  if (f.grupoId && s.grupoId !== f.grupoId) return false;
  const q = f.q.trim().toLocaleLowerCase("es");
  if (!q) return true;
  const proyecto = ctx?.proyectos.find((p) => p.id === s.proyectoId)?.nombre ?? "";
  const jefatura = ctx?.personas.find((p) => p.id === s.solicitanteId)?.nombre ?? "";
  const grupo = ctx?.grupos.find((g) => g.id === s.grupoId)?.nombre ?? "";
  const textos = [s.folio, proyecto, jefatura, grupo, TIPO_SOLICITUD[s.tipo].nombre, ...s.lineas.map((l) => l.tecnico.nombre)];
  return textos.some((t) => t.toLocaleLowerCase("es").includes(q));
}
