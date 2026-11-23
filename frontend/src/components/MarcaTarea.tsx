import type { ReactNode } from "react";
import { AREA_POR_ID, ETIQUETA_ESTADO_TAREA, TAREA_POR_ID } from "@/domain/constantes";
import { diasHabiles, fmt, fmtRel } from "@/domain/fechas";
import type { Contexto, EstadoTarea, TareaIngreso } from "@/domain/types";

/** Ícono de verificación del prototipo (ICON_CHECK). */
export function IconoCheck() {
  return (
    <svg viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M2.5 6.3l2.2 2.2 4.8-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Texto del tooltip de una marca, idéntico al de la función mark del prototipo. */
export function textoMarca(k: TareaIngreso, ctx: Pick<Contexto, "personas">): string {
  const def = TAREA_POR_ID[k.defId];
  const area = AREA_POR_ID[def.areaId].nombre;
  const lab = ETIQUETA_ESTADO_TAREA[k.estado];
  let tip = `${def.nombre} · ${area}\n${lab}\nPlazo: ${fmt(k.plazo)} (${fmtRel(def.offset)})`;
  if (k.cerradaEl) tip += `\nCerrada: ${fmt(k.cerradaEl)}` + (k.atraso ? ` · ${k.atraso} d de atraso` : "");
  if (k.estado === "vencida") tip += `\nAtraso: ${k.atraso} días hábiles`;
  if (k.estado === "bloqueada") {
    tip +=
      `\nEspera: ${k.bloqueadaPor.map((b) => TAREA_POR_ID[b].nombre + " (" + AREA_POR_ID[TAREA_POR_ID[b].areaId].nombre + ")").join(", ")}` +
      (k.atraso ? `\nPlazo superado por dependencia` : "");
  }
  if (k.estado !== "anulada") {
    tip += `\nResponsable: ${ctx.personas.find((p) => p.id === k.responsableId)?.nombre ?? k.responsableId}`;
  }
  return tip;
}

interface MarcaProps {
  tarea: TareaIngreso;
  contexto: Pick<Contexto, "personas" | "hoy" | "feriados">;
}

/** Celda .mk con su tooltip (función mark del prototipo). */
export function MarcaTarea({ tarea: k, contexto }: MarcaProps) {
  const def = TAREA_POR_ID[k.defId];
  const lab = ETIQUETA_ESTADO_TAREA[k.estado];
  let contenido: ReactNode = null;
  if (k.estado === "ok" || k.estado === "tarde") contenido = <IconoCheck />;
  else if (k.estado === "vencida") contenido = "+" + k.atraso;
  else if (k.estado === "porvencer") contenido = diasHabiles(contexto.hoy, k.plazo, contexto.feriados) === 0 ? "hoy" : "1d";
  else if (k.estado === "bloqueada") contenido = "···";
  else if (k.estado === "anulada") contenido = "—";
  return (
    <span className={`mk ${k.estado}`} data-tip={textoMarca(k, contexto)} aria-label={`${def.corto}: ${lab}`}>
      {contenido}
    </span>
  );
}

/** Marca sin tarea, para leyendas ("A tiempo", "Vencida (días)"…). */
export function MarcaEjemplo({ estado, children }: { estado: EstadoTarea; children?: ReactNode }) {
  return <span className={`mk ${estado}`}>{children}</span>;
}
