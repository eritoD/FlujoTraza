/**
 * Solicitudes de Logística (ARQUITECTURA.md §5): derivación desde los ingresos, plazo y semáforo,
 * máquina de estados y acciones disponibles. Lógica pura: la usa el mock y sirve de especificación
 * para el backend.
 */
import {
  AREA_POR_ID,
  ESTADOS_SOLICITUD_ABIERTOS,
  SUFIJO_SKU_POR_DEFINIR,
  TALLA_POR_DEFINIR,
  TAREA_POR_ID,
  TIPO_SOLICITUD,
} from "./constantes";
import { diasHabiles, fmt, sumarHabiles } from "./fechas";
import type {
  AccionSolicitud,
  Cargo,
  ContadoresSolicitud,
  EstadoLinea,
  EstadoSolicitud,
  ISODate,
  Ingreso,
  IngresoId,
  ItemCatalogo,
  ItemCatalogoId,
  ItemSolicitud,
  LineaSolicitud,
  PlantillaDotacion,
  PlazoSolicitud,
  ProyectoId,
  SkuId,
  Solicitud,
  SolicitudDetalle,
  EventoSolicitud,
  TareaDefId,
  Tallas,
  TipoSolicitud,
} from "./types";

/* ------------------------------------------------------------------ */
/* Hechos: lo que se guarda. El resto se deriva a la fecha de corte.   */
/* ------------------------------------------------------------------ */

export type LineaHechos = Omit<LineaSolicitud, "estado" | "bloqueadaPor">;

export interface SolicitudHechos
  extends Omit<Solicitud, "modalidad" | "plazo" | "faltaStock" | "enEspera" | "contadores" | "descripcion" | "lineas"> {
  lineas: LineaHechos[];
}

/* ------------------------------------------------------------------ */
/* Dotación, tallas y SKU                                              */
/* ------------------------------------------------------------------ */

/** Ítems que corresponden a un técnico para un tipo de solicitud (suma las plantillas que aplican). */
export function resolverDotacion(
  dotaciones: readonly PlantillaDotacion[],
  tipo: TipoSolicitud,
  cargo: Cargo,
  proyectoId: ProyectoId,
): { itemId: ItemCatalogoId; cantidad: number }[] {
  const acumulado = new Map<ItemCatalogoId, number>();
  for (const p of dotaciones) {
    if (p.tipo !== tipo) continue;
    if (p.cargo !== null && p.cargo !== cargo) continue;
    if (p.proyectoId !== null && p.proyectoId !== proyectoId) continue;
    for (const it of p.items) acumulado.set(it.itemId, (acumulado.get(it.itemId) ?? 0) + it.cantidad);
  }
  return [...acumulado.entries()].map(([itemId, cantidad]) => ({ itemId, cantidad }));
}

/**
 * Talla del técnico para un ítem; null si es talla única. Si la ficha aún no tiene la talla
 * devuelve TALLA_POR_DEFINIR.
 */
export function tallaPara(item: ItemCatalogo, tallas: Tallas): string | null {
  if (item.tipoTalla === "calzado") return tallas.calzado == null ? TALLA_POR_DEFINIR : String(tallas.calzado);
  if (item.tipoTalla === "ropa") return tallas.ropa ?? TALLA_POR_DEFINIR;
  return null;
}

export function skuDe(itemId: ItemCatalogoId, talla: string | null): SkuId {
  if (talla === TALLA_POR_DEFINIR) return `${itemId}:${SUFIJO_SKU_POR_DEFINIR}`;
  return talla ? `${itemId}:${talla}` : itemId;
}

/** El ítem espera que RRHH registre la talla del técnico: no se puede reservar ni entra al catastro. */
export function tallaPorDefinir(i: Pick<ItemSolicitud, "talla">): boolean {
  return i.talla === TALLA_POR_DEFINIR;
}

/* ------------------------------------------------------------------ */
/* Estados y plazo                                                     */
/* ------------------------------------------------------------------ */

export function estaAbierta(estado: EstadoSolicitud): boolean {
  return ESTADOS_SOLICITUD_ABIERTOS.includes(estado);
}

/** Estado de una línea: anulada → entregada → lista (todo reservado) → pendiente. */
export function estadoLinea(l: LineaHechos, cancelado: boolean): EstadoLinea {
  if (cancelado) return "anulada";
  if (l.entregadaEl) return "entregada";
  if (l.items.length && l.items.every((i) => i.estado === "reservado" || i.estado === "entregado")) return "lista";
  return "pendiente";
}

/** Dependencias de la tarea de la línea aún sin cerrar en el ingreso del técnico. */
export function bloqueoLinea(tareaDefId: TareaDefId, ingreso: Pick<Ingreso, "tareas"> | undefined): TareaDefId[] {
  if (!ingreso) return [];
  return TAREA_POR_ID[tareaDefId].deps.filter((d) => !ingreso.tareas[d].cerradaEl);
}

/** Concordancia de un adjetivo con el tipo: ("epp","atrasad") → "atrasado"; herramientas → "atrasadas". */
export function concordar(tipo: TipoSolicitud, raiz: string): string {
  const t = TIPO_SOLICITUD[tipo];
  return raiz + (t.genero === "m" ? "o" : "a") + (t.plural ? "s" : "");
}

/** "vence" o "vencen" según el tipo. */
export function verboVencer(tipo: TipoSolicitud): string {
  return TIPO_SOLICITUD[tipo].plural ? "vencen" : "vence";
}

function plural(n: number, s: string, p: string): string {
  return n === 1 ? s : p;
}

/**
 * Plazo, semáforo y texto de una solicitud (§5.2), evaluado en orden:
 * entregada → anulada → en espera → atrasada → vence hoy → vence mañana → quedan N días.
 */
export function calcularPlazo(args: {
  tipo: TipoSolicitud;
  diaD: ISODate;
  estado: EstadoSolicitud;
  cerradaEl: ISODate | null;
  enEspera: boolean;
  /** Área que se espera, para "En espera de TI". */
  areaEspera?: string;
  hoy: ISODate;
  feriados?: readonly ISODate[];
}): PlazoSolicitud {
  const { tipo, diaD, estado, cerradaEl, enEspera, areaEspera, hoy, feriados = [] } = args;
  const offset = TAREA_POR_ID[TIPO_SOLICITUD[tipo].tareaDefId].offset;
  const fecha = sumarHabiles(diaD, offset, feriados);
  const diasRestantes = diasHabiles(hoy, fecha, feriados);
  const abierta = estaAbierta(estado);
  const atraso = abierta && diasRestantes < 0 ? -diasRestantes : 0;
  const base = { fecha, offset, diasRestantes, atraso };
  if (estado === "entregada") return { ...base, semaforo: null, texto: `Entregada ${fmt(cerradaEl)}` };
  if (estado === "anulada") return { ...base, semaforo: null, texto: "Anulada" };
  if (enEspera) return { ...base, semaforo: null, texto: `En espera de ${areaEspera ?? "otra área"}` };
  if (diasRestantes < 0) {
    const n = -diasRestantes;
    return { ...base, semaforo: "crit", texto: `Atrasada ${n} ${plural(n, "día", "días")}` };
  }
  if (diasRestantes === 0) return { ...base, semaforo: "warn", texto: "Vence hoy" };
  if (diasRestantes === 1) return { ...base, semaforo: "warn", texto: "Vence mañana" };
  return { ...base, semaforo: "ok", texto: `Quedan ${diasRestantes} días hábiles` };
}

/* ------------------------------------------------------------------ */
/* Derivación                                                          */
/* ------------------------------------------------------------------ */

/** Deriva una solicitud completa a partir de sus hechos y de los ingresos vigentes. */
export function derivarSolicitud(
  h: SolicitudHechos,
  ingresos: ReadonlyMap<IngresoId, Ingreso>,
  hoy: ISODate,
  feriados: readonly ISODate[] = [],
): Solicitud {
  const lineas: LineaSolicitud[] = h.lineas.map((l) => {
    const ing = ingresos.get(l.ingresoId);
    const estado = estadoLinea(l, Boolean(ing?.cancelado));
    const bloqueadaPor = estado === "pendiente" || estado === "lista" ? bloqueoLinea(l.tareaDefId, ing) : [];
    return {
      ...l,
      tecnico: { ...l.tecnico, tallas: { ...l.tecnico.tallas } },
      items: l.items.map((i) => ({ ...i })),
      estado,
      bloqueadaPor,
    };
  });
  const activas = lineas.filter((l) => l.estado !== "anulada");
  const porEntregar = activas.filter((l) => l.estado !== "entregada");
  const contadores: ContadoresSolicitud = {
    lineas: activas.length,
    lineasEntregadas: activas.filter((l) => l.estado === "entregada").length,
    lineasListas: activas.filter((l) => l.estado === "lista").length,
    lineasBloqueadas: porEntregar.filter((l) => l.bloqueadaPor.length > 0).length,
    unidades: activas.reduce((s, l) => s + l.items.reduce((x, i) => x + i.cantidad, 0), 0),
    itemsFaltantes: activas.reduce((s, l) => s + l.items.filter((i) => i.estado === "faltante").length, 0),
  };
  const abierta = estaAbierta(h.estado);
  const enEspera =
    abierta &&
    porEntregar.length > 0 &&
    porEntregar.every((l) => l.bloqueadaPor.length > 0 && l.estado === "lista");
  const primerBloqueo = porEntregar.find((l) => l.bloqueadaPor.length)?.bloqueadaPor[0];
  const areaEspera = primerBloqueo ? AREA_POR_ID[TAREA_POR_ID[primerBloqueo].areaId].nombre : undefined;
  const plazo = calcularPlazo({
    tipo: h.tipo,
    diaD: h.diaD,
    estado: h.estado,
    cerradaEl: h.cerradaEl,
    enEspera,
    areaEspera,
    hoy,
    feriados,
  });
  const nTec = activas.length || lineas.length;
  const descripcion = `${TIPO_SOLICITUD[h.tipo].nombre} para ${nTec} ${plural(nTec, "técnico", "técnicos")} · ${contadores.unidades} ${plural(contadores.unidades, "unidad", "unidades")}`;
  return {
    id: h.id,
    folio: h.folio,
    tipo: h.tipo,
    modalidad: nTec > 1 ? "grupal" : "unitaria",
    tareaDefId: h.tareaDefId,
    proyectoId: h.proyectoId,
    grupoId: h.grupoId,
    diaD: h.diaD,
    solicitanteId: h.solicitanteId,
    creadaEl: h.creadaEl,
    estado: h.estado,
    responsableId: h.responsableId,
    tomadaEl: h.tomadaEl,
    cerradaEl: h.cerradaEl,
    plazo,
    faltaStock: contadores.itemsFaltantes > 0,
    enEspera,
    contadores,
    descripcion,
    lineas,
  };
}

/* ------------------------------------------------------------------ */
/* Máquina de estados                                                  */
/* ------------------------------------------------------------------ */

/** Líneas que se pueden entregar ahora: lista y sin bloqueo. */
export function lineasEntregables(s: Solicitud): LineaSolicitud[] {
  return s.lineas.filter((l) => l.estado === "lista" && l.bloqueadaPor.length === 0);
}

/** Ítems de líneas activas sin entregar que aún no están reservados. */
export function itemsPorReservar(s: Solicitud): ItemSolicitud[] {
  return s.lineas
    .filter((l) => l.estado === "pendiente" || l.estado === "lista")
    .flatMap((l) => l.items.filter((i) => i.estado !== "reservado" && i.estado !== "entregado"));
}

export function puedeMarcarLista(s: Solicitud): boolean {
  return s.estado === "en_preparacion" && itemsPorReservar(s).length === 0 && s.contadores.lineasEntregadas < s.contadores.lineas;
}

export function puedeLiberar(s: Solicitud): boolean {
  return (s.estado === "tomada" || s.estado === "en_preparacion") && s.contadores.lineasEntregadas === 0;
}

/** Acciones que la interfaz puede ofrecer (§5.3). */
export function accionesDisponibles(s: Solicitud): AccionSolicitud[] {
  const a: AccionSolicitud[] = [];
  switch (s.estado) {
    case "nueva":
      if (!s.responsableId) a.push("tomar");
      break;
    case "tomada":
      a.push("iniciar_preparacion");
      if (puedeLiberar(s)) a.push("liberar");
      break;
    case "en_preparacion":
      if (puedeMarcarLista(s)) a.push("marcar_lista");
      if (lineasEntregables(s).length) a.push("entregar");
      if (puedeLiberar(s)) a.push("liberar");
      break;
    case "lista":
      if (lineasEntregables(s).length) a.push("entregar");
      a.push("volver_a_preparacion");
      break;
    case "entregada":
    case "anulada":
      break;
  }
  return a;
}

export function aDetalle(s: Solicitud, historial: EventoSolicitud[]): SolicitudDetalle {
  return { ...s, historial, accionesDisponibles: accionesDisponibles(s) };
}

/**
 * Orden de bandeja: abiertas antes que cerradas; entre abiertas, las que no están en espera
 * primero y luego menor tiempo restante (las atrasadas quedan arriba); cerradas, la más reciente primero.
 */
export function compararUrgencia(a: Solicitud, b: Solicitud): number {
  const ca = estaAbierta(a.estado) ? 0 : 1;
  const cb = estaAbierta(b.estado) ? 0 : 1;
  if (ca !== cb) return ca - cb;
  if (ca === 1) return (b.cerradaEl ?? "").localeCompare(a.cerradaEl ?? "") || a.folio.localeCompare(b.folio);
  return (
    Number(a.enEspera) - Number(b.enEspera) ||
    a.plazo.diasRestantes - b.plazo.diasRestantes ||
    Number(b.faltaStock) - Number(a.faltaStock) ||
    a.folio.localeCompare(b.folio)
  );
}
