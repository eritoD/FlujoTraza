/**
 * Ayudas puras de presentación para la bandeja y el detalle de solicitudes (paquete C).
 * Sin React: se prueban en __tests__/apoyo.test.ts.
 */
import { AREA_POR_ID, TAREA_POR_ID, TIPO_SOLICITUD } from "@/domain/constantes";
import { compararTalla } from "@/domain/catastro";
import type {
  Contexto,
  EstadoItemSolicitud,
  EstadoSolicitud,
  EventoSolicitud,
  ISODate,
  ItemCatalogo,
  ItemSolicitud,
  ItemSolicitudId,
  LineaSolicitud,
  PersonaId,
  SkuId,
  Solicitud,
  TareaDefId,
} from "@/domain/types";
import { ApiError } from "@/services/api";

export function plural(n: number, singular: string, pluralTxt: string): string {
  return n === 1 ? singular : pluralTxt;
}

const PLURAL_UNIDAD: Record<string, string> = {
  unidad: "unidades",
  par: "pares",
  set: "sets",
  conjunto: "conjuntos",
  cuenta: "cuentas",
};

/** "2 pares", "1 unidad", "3 conjuntos". */
export function cantidadConUnidad(n: number, unidad: string): string {
  return `${n} ${n === 1 ? unidad : (PLURAL_UNIDAD[unidad] ?? `${unidad}s`)}`;
}

export function nombrePersona(ctx: Contexto | undefined, id: PersonaId | null | undefined): string {
  if (!id) return "";
  return ctx?.personas.find((p) => p.id === id)?.nombre ?? id;
}

export function nombreProyecto(ctx: Contexto | undefined, id: string): string {
  return ctx?.proyectos.find((p) => p.id === id)?.nombre ?? id;
}

export function nombreGrupo(ctx: Contexto | undefined, id: string): string {
  return ctx?.grupos.find((g) => g.id === id)?.nombre ?? id;
}

/** Líneas que cuentan (no anuladas). */
export function lineasActivas(s: Solicitud): LineaSolicitud[] {
  return s.lineas.filter((l) => l.estado !== "anulada");
}

/** "EPP para 4 técnicos" o, si es unitaria, "EPP para Matías Araya". */
export function tituloSolicitud(s: Solicitud): string {
  const tipo = TIPO_SOLICITUD[s.tipo].nombre;
  const activas = lineasActivas(s);
  if (activas.length === 1) return `${tipo} para ${activas[0].tecnico.nombre}`;
  const n = activas.length || s.lineas.length;
  return `${tipo} para ${n} ${plural(n, "técnico", "técnicos")}`;
}

/** "4 técnicos · 28 unidades" (en Suite: "4 técnicos · 4 cuentas"). */
export function resumenQueSePide(s: Solicitud): string {
  const n = s.contadores.lineas || s.lineas.length;
  const tec = `${n} ${plural(n, "técnico", "técnicos")}`;
  if (s.tipo === "suite") return `${tec} · ${cantidadConUnidad(s.contadores.unidades, "cuenta")}`;
  return `${tec} · ${s.contadores.unidades} ${plural(s.contadores.unidades, "unidad", "unidades")}`;
}

/**
 * Qué espera una línea bloqueada, agrupado por área:
 * ["cuenta"] → "Espera a TI: Cuenta y correo".
 */
export function textoEspera(bloqueadaPor: readonly TareaDefId[]): string {
  const porArea = new Map<string, string[]>();
  for (const t of bloqueadaPor) {
    const def = TAREA_POR_ID[t];
    const area = AREA_POR_ID[def.areaId].nombre;
    porArea.set(area, [...(porArea.get(area) ?? []), def.nombre]);
  }
  return [...porArea.entries()].map(([area, tareas]) => `Espera a ${area}: ${tareas.join(", ")}`).join(" · ");
}

/** Texto de la acción de entrega según el tipo: "Entregar" o "Crear cuentas". */
export function verboEntrega(s: Pick<Solicitud, "tipo">): string {
  return s.tipo === "suite" ? "Crear cuentas" : "Entregar";
}

/* ------------------------------------------------------------------ */
/* Consolidado por ítem y talla                                         */
/* ------------------------------------------------------------------ */

export interface ItemConTecnico {
  item: ItemSolicitud;
  linea: LineaSolicitud;
}

export interface FilaConsolidada {
  skuId: SkuId;
  nombre: string;
  talla: string | null;
  unidad: string;
  controlaStock: boolean;
  /** Unidades pedidas en líneas activas. */
  cantidad: number;
  /** Unidades por estado del ítem. */
  porEstado: Record<EstadoItemSolicitud, number>;
  items: ItemConTecnico[];
  /** Notas de faltante distintas. */
  notas: string[];
}

function itemDe(catalogo: readonly ItemCatalogo[], id: string): ItemCatalogo | undefined {
  return catalogo.find((c) => c.id === id);
}

/** Agrupa los ítems de las líneas activas por SKU, en el orden del catálogo y luego por talla. */
export function consolidar(s: Solicitud, catalogo: readonly ItemCatalogo[]): FilaConsolidada[] {
  const filas = new Map<SkuId, FilaConsolidada>();
  for (const linea of lineasActivas(s)) {
    for (const item of linea.items) {
      let f = filas.get(item.skuId);
      if (!f) {
        const cat = itemDe(catalogo, item.itemId);
        f = {
          skuId: item.skuId,
          nombre: cat?.nombre ?? item.itemId,
          talla: item.talla,
          unidad: cat?.unidad ?? "unidad",
          controlaStock: cat?.controlaStock ?? true,
          cantidad: 0,
          porEstado: { pendiente: 0, reservado: 0, faltante: 0, entregado: 0 },
          items: [],
          notas: [],
        };
        filas.set(item.skuId, f);
      }
      f.cantidad += item.cantidad;
      f.porEstado[item.estado] += item.cantidad;
      f.items.push({ item, linea });
      if (item.estado === "faltante" && item.nota && !f.notas.includes(item.nota)) f.notas.push(item.nota);
    }
  }
  const orden = (id: string) => {
    const i = catalogo.findIndex((c) => c.id === id);
    return i < 0 ? 999 : i;
  };
  return [...filas.values()].sort(
    (a, b) => orden(a.items[0].item.itemId) - orden(b.items[0].item.itemId) || compararTalla(a.talla, b.talla),
  );
}

/** Ítems de la fila (sin entregar) que están en alguno de los estados dados. */
export function idsEnEstado(fila: FilaConsolidada, estados: readonly EstadoItemSolicitud[]): ItemSolicitudId[] {
  return fila.items
    .filter(({ item, linea }) => linea.estado !== "entregada" && estados.includes(item.estado))
    .map(({ item }) => item.id);
}

/** Estado resumido de la fila: "Reservado", "Falta stock", o mezcla "2 reservados · 1 pendiente". */
export function estadoFila(f: FilaConsolidada): { texto: string; nivel: "ok" | "warn" | "crit" | "neutral" } {
  const e = f.porEstado;
  const partes: string[] = [];
  if (e.entregado) partes.push(`${e.entregado} ${plural(e.entregado, "entregado", "entregados")}`);
  if (e.reservado) partes.push(`${e.reservado} ${plural(e.reservado, "reservado", "reservados")}`);
  if (e.faltante) partes.push(`${e.faltante} sin stock`);
  if (e.pendiente) partes.push(`${e.pendiente} por reservar`);
  const nivel = e.faltante ? "crit" : e.pendiente ? "neutral" : "ok";
  if (partes.length === 1) {
    const texto = e.entregado ? "Entregado" : e.reservado ? "Reservado" : e.faltante ? "Falta stock" : "Por reservar";
    return { texto, nivel };
  }
  return { texto: partes.join(" · "), nivel };
}

/* ------------------------------------------------------------------ */
/* Etapas y bitácora                                                    */
/* ------------------------------------------------------------------ */

/** Fecha en que se alcanzó cada etapa, según los hechos y la bitácora (la más reciente gana). */
export function fechasEtapas(
  s: Solicitud & { historial: EventoSolicitud[] },
): Partial<Record<EstadoSolicitud, ISODate | null>> {
  const r: Partial<Record<EstadoSolicitud, ISODate | null>> = { nueva: s.creadaEl };
  const eventos = [...s.historial].sort((a, b) => a.fecha.localeCompare(b.fecha));
  for (const ev of eventos) if (ev.estadoNuevo) r[ev.estadoNuevo] = ev.fecha.slice(0, 10);
  if (s.tomadaEl) r.tomada = s.tomadaEl;
  if (s.cerradaEl) r.entregada = s.cerradaEl;
  return r;
}

/** "12 nov · 09:30" a partir de un instante ISO. */
export function horaDe(fecha: string): string {
  const m = /T(\d{2}:\d{2})/.exec(fecha);
  return m ? m[1] : "";
}

/* ------------------------------------------------------------------ */
/* Errores                                                              */
/* ------------------------------------------------------------------ */

/** Frase clara para el personal de bodega a partir de un error del servicio. */
export function mensajeAccion(e: unknown): string {
  if (e instanceof ApiError) {
    switch (e.codigo) {
      case "conflicto":
        return `${e.message} La solicitud se actualizó para mostrar quién la tiene ahora.`;
      case "stock_insuficiente": {
        const d = e.detalle as { disponible?: number; solicitado?: number } | undefined;
        const cifras =
          d && typeof d.disponible === "number" && typeof d.solicitado === "number"
            ? `Se necesitan ${d.solicitado} y en bodega quedan ${d.disponible} disponibles.`
            : e.message;
        return `No alcanza el stock para reservar. ${cifras} Puede marcarlo como "Falta stock" para avisar a la jefatura.`;
      }
      case "linea_bloqueada": {
        const tareas = (e.detalle?.bloqueadaPor as TareaDefId[] | undefined) ?? [];
        const espera = tareas.length ? ` ${textoEspera(tareas)}.` : "";
        return `Todavía no se puede entregar. ${e.message}${espera} Puede dejarlo preparado y entregar cuando se libere.`;
      }
      case "transicion_invalida":
        return `${e.message} La solicitud se actualizó con su estado actual.`;
      case "no_encontrado":
        return "La solicitud ya no existe.";
      case "red":
        return "No hay conexión con el servidor. Revise la red e intente de nuevo.";
      case "validacion":
        return e.message;
    }
  }
  if (e instanceof Error && e.message) return e.message;
  return "Ocurrió un error inesperado. Intente de nuevo.";
}
