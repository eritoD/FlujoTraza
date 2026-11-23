/** Ayudas de presentación compartidas por las pantallas de RRHH. */
import type { Contexto, GrupoId, PersonaId, ProyectoId } from "@/domain/types";

export const nombreProyecto = (ctx: Contexto, id: ProyectoId) => ctx.proyectos.find((p) => p.id === id)?.nombre ?? id;
export const nombreGrupo = (ctx: Contexto, id: GrupoId) => ctx.grupos.find((g) => g.id === id)?.nombre ?? id;
export const nombrePersona = (ctx: Contexto, id: PersonaId) => ctx.personas.find((p) => p.id === id)?.nombre ?? id;

/** "/rrhh/personas/ing-31". */
export const rutaFicha = (ingresoId: string) => `/rrhh/personas/${encodeURIComponent(ingresoId)}`;

/** "1 día hábil" / "3 días hábiles". */
export const diasHab = (n: number) => `${n} ${Math.abs(n) === 1 ? "día hábil" : "días hábiles"}`;
