/**
 * Datos nuevos de Logística para el mock (ARQUITECTURA.md §4.3): tallas, solicitudes con su estado
 * inicial coherente con las tareas ya generadas, y stock inicial.
 *
 * Usa SOLO el segundo flujo de azar (semilla 20261113), en este orden: tallas, solicitudes, stock.
 * No toca el flujo del generador de ingresos.
 */
import { TAREA_POR_ID, TIPOS_SOLICITUD, TIPO_SOLICITUD } from "@/domain/constantes";
import { diasHabiles, maxFecha, minFecha, sumarHabiles } from "@/domain/fechas";
import { completarTecnico, type IngresoHechos } from "@/domain/reglasIngreso";
import {
  bloqueoLinea,
  estaAbierta,
  resolverDotacion,
  skuDe,
  tallaPara,
  type LineaHechos,
  type SolicitudHechos,
} from "@/domain/solicitudes";
import type {
  EstadoSolicitud,
  ISODate,
  ISODateTime,
  Ingreso,
  ItemCatalogo,
  ItemSolicitud,
  PersonaId,
  SkuId,
  Solicitud,
  Stock,
  Tallas,
  TipoEventoSolicitud,
} from "@/domain/types";
import type { Azar } from "./rng";
import {
  CATALOGO,
  DOTACIONES,
  GRUPOS,
  PERSONAS,
  PROYECTOS,
  TALLAS_CALZADO,
  TALLAS_ROPA,
} from "./maestros";

/* ---------- Tallas ---------- */

export function generarTallas(azar: Azar, n: number): Tallas[] {
  const r: Tallas[] = [];
  for (let i = 0; i < n; i++) {
    const calzado = azar.pick(TALLAS_CALZADO);
    const ropa = azar.pick(TALLAS_ROPA);
    r.push({ calzado, ropa });
  }
  return r;
}

/* ---------- Bitácora ---------- */

export function nombrePersona(id: PersonaId | null): string {
  if (!id) return "El sistema";
  return PERSONAS.find((p) => p.id === id)?.nombre ?? id;
}

/** Instante en la zona de Chile continental para una fecha y hora fija. */
export function instante(fecha: ISODate, hora: string): ISODateTime {
  return `${fecha}T${hora}:00-03:00`;
}

export interface EventoNuevo {
  solicitudId: string;
  tipo: TipoEventoSolicitud;
  fecha: ISODateTime;
  autorId: PersonaId | null;
  texto: string;
  estadoAnterior?: EstadoSolicitud;
  estadoNuevo?: EstadoSolicitud;
  lineaId?: string;
  itemSolicitudId?: string;
}

/** Verbo de entrega según tipo: "entregó EPP a", "entregó herramientas a", "creó la cuenta Suite de". */
export function textoEntrega(tipo: Solicitud["tipo"], autor: string, tecnico: string): string {
  if (tipo === "suite") return `${autor} creó la cuenta Suite de ${tecnico}`;
  if (tipo === "herramientas") return `${autor} entregó herramientas a ${tecnico}`;
  return `${autor} entregó EPP a ${tecnico}`;
}

/* ---------- Solicitudes ---------- */

const NOTA_FALTANTE = "Sin stock de esta talla; se pidió compra.";

interface Borrador {
  h: SolicitudHechos;
  diasRestantes: number;
  /** "proxima" = faltan 0 a 2 días; "vencida" = plazo superado; sin entregas en ambos casos. */
  grupo: "proxima" | "vencida" | null;
}

function itemsControlados(l: LineaHechos): ItemSolicitud[] {
  return l.items.filter((i) => CATALOGO.find((c) => c.id === i.itemId)?.controlaStock);
}

function marcarFaltante(h: SolicitudHechos, cancelados: Set<string>): void {
  const activas = h.lineas.filter((l) => !cancelados.has(l.ingresoId) && !l.entregadaEl);
  const candidatos = activas.flatMap(itemsControlados);
  const zapato = candidatos.find((i) => CATALOGO.find((c) => c.id === i.itemId)?.tipoTalla === "calzado");
  const elegido = zapato ?? candidatos[0];
  if (!elegido) return;
  // El faltante se declara por ítem y talla completos dentro de la solicitud.
  for (const l of activas) {
    for (const i of l.items) {
      if (i.skuId === elegido.skuId) {
        i.estado = "faltante";
        i.nota = NOTA_FALTANTE;
      }
    }
  }
}

function reiniciarItems(h: SolicitudHechos): void {
  for (const l of h.lineas) {
    if (l.entregadaEl) continue;
    for (const i of l.items) {
      const controla = CATALOGO.find((c) => c.id === i.itemId)?.controlaStock;
      i.estado = controla ? "pendiente" : "reservado";
      delete i.nota;
    }
  }
}

export interface ResultadoSolicitudes {
  solicitudes: SolicitudHechos[];
  eventos: EventoNuevo[];
}

/**
 * Una solicitud por (grupo, proyecto, tipo). Fija el estado inicial según la tabla de §4.3 y
 * enlaza cada tarea de Logística del ingreso con su línea (muta `hechos`).
 */
export function generarSolicitudes(
  hechos: IngresoHechos[],
  derivados: Map<string, Ingreso>,
  azar: Azar,
  hoy: ISODate,
): ResultadoSolicitudes {
  const cancelados = new Set(hechos.filter((h) => h.cancelado).map((h) => h.id));

  // 1. Combinaciones en orden de grupo, proyecto y tipo; luego por fecha de creación.
  const combos: { grupoId: string; proyectoId: string; tipo: Solicitud["tipo"]; ings: IngresoHechos[]; creadaEl: ISODate }[] = [];
  for (const g of GRUPOS) {
    for (const p of PROYECTOS) {
      const ings = hechos.filter((h) => h.grupoId === g.id && h.proyectoId === p.id);
      if (!ings.length) continue;
      const creadaEl = minFecha(...ings.map((i) => i.preAviso)) as ISODate;
      for (const tipo of TIPOS_SOLICITUD) combos.push({ grupoId: g.id, proyectoId: p.id, tipo, ings, creadaEl });
    }
  }
  combos.sort((a, b) => a.creadaEl.localeCompare(b.creadaEl));

  // 2. Hechos de cada solicitud y sus líneas.
  const borradores: Borrador[] = combos.map((c, idx) => {
    const folio = `SOL-${String(idx + 1).padStart(4, "0")}`;
    const proyecto = PROYECTOS.find((p) => p.id === c.proyectoId)!;
    const tareaDefId = TIPO_SOLICITUD[c.tipo].tareaDefId;
    const diaD = c.ings[0].diaD;
    const lineas: LineaHechos[] = c.ings.map((ing, k) => {
      const lineaId = `${folio}-L${k + 1}`;
      const tarea = ing.tareas[tareaDefId];
      tarea.solicitudId = folio;
      tarea.lineaId = lineaId;
      const entregada = Boolean(tarea.cerradaEl) && !ing.cancelado;
      const items: ItemSolicitud[] = resolverDotacion(DOTACIONES, c.tipo, ing.tecnico.cargo, c.proyectoId).map((d, j) => {
        const item = CATALOGO.find((x) => x.id === d.itemId)!;
        const talla = tallaPara(item, ing.tecnico.tallas);
        return {
          id: `${lineaId}-${j + 1}`,
          itemId: item.id,
          skuId: skuDe(item.id, talla),
          talla,
          cantidad: d.cantidad,
          estado: entregada ? "entregado" : item.controlaStock ? "pendiente" : "reservado",
        };
      });
      return {
        id: lineaId,
        solicitudId: folio,
        ingresoId: ing.id,
        tecnico: completarTecnico(ing.tecnico, ing.preAviso),
        tareaDefId,
        items,
        entregadaEl: entregada ? tarea.cerradaEl : null,
        entregadaPorId: entregada ? proyecto.bodegaResponsableId : null,
      };
    });
    const h: SolicitudHechos = {
      id: folio,
      folio,
      tipo: c.tipo,
      tareaDefId,
      proyectoId: c.proyectoId,
      grupoId: c.grupoId,
      diaD,
      solicitanteId: proyecto.jefaturaId,
      creadaEl: c.creadaEl,
      estado: "nueva",
      responsableId: null,
      tomadaEl: null,
      cerradaEl: null,
      lineas,
    };

    // 3. Estado inicial (tabla de §4.3).
    const plazo = sumarHabiles(diaD, TAREA_POR_ID[tareaDefId].offset);
    const diasRestantes = diasHabiles(hoy, plazo);
    const activas = lineas.filter((l) => !cancelados.has(l.ingresoId));
    const entregadas = activas.filter((l) => l.entregadaEl);
    const bodega = proyecto.bodegaResponsableId;
    const fechasEntrega = entregadas.map((l) => l.entregadaEl);
    const tomadaInicial = (): ISODate =>
      minFecha(
        maxFecha(c.creadaEl, sumarHabiles(minFecha(...fechasEntrega) ?? hoy, -1)),
        minFecha(...fechasEntrega) ?? hoy,
      ) as ISODate;
    let grupo: Borrador["grupo"] = null;

    if (!activas.length) {
      h.estado = "anulada";
    } else if (entregadas.length === activas.length) {
      h.estado = "entregada";
      h.responsableId = bodega;
      h.tomadaEl = tomadaInicial();
      h.cerradaEl = maxFecha(...fechasEntrega);
    } else if (entregadas.length > 0) {
      h.estado = "lista";
      h.responsableId = bodega;
      h.tomadaEl = tomadaInicial();
      for (const l of activas) if (!l.entregadaEl) for (const i of l.items) i.estado = "reservado";
    } else {
      const todasBloqueadas = activas.every((l) => bloqueoLinea(tareaDefId, derivados.get(l.ingresoId)).length > 0);
      if (c.tipo === "suite" && todasBloqueadas) {
        h.estado = "nueva"; // en espera de TI
      } else if (diasRestantes >= 3) {
        h.estado = "nueva";
      } else if (diasRestantes >= 0) {
        grupo = "proxima";
        h.responsableId = bodega;
        h.tomadaEl = maxFecha(c.creadaEl, sumarHabiles(hoy, -1)) as ISODate;
        if (azar.rnd() < 0.5) {
          h.estado = "tomada";
        } else {
          h.estado = "en_preparacion";
          for (const l of activas) for (const i of itemsControlados(l)) if (azar.rnd() < 0.5) i.estado = "reservado";
        }
      } else {
        grupo = "vencida";
      }
    }
    return { h, diasRestantes, grupo };
  });

  // 4. Vencidas sin entregas: en preparación con faltante; la de Suite (o la última) queda nueva y sin tomar.
  const vencidas = borradores.filter((b) => b.grupo === "vencida");
  const sinTomar = vencidas.find((b) => b.h.tipo === "suite") ?? vencidas[vencidas.length - 1];
  for (const b of vencidas) {
    const proyecto = PROYECTOS.find((p) => p.id === b.h.proyectoId)!;
    if (b === sinTomar) {
      b.h.estado = "nueva";
      continue;
    }
    b.h.estado = "en_preparacion";
    b.h.responsableId = proyecto.bodegaResponsableId;
    b.h.tomadaEl = maxFecha(b.h.creadaEl, sumarHabiles(hoy, -3)) as ISODate;
    for (const l of b.h.lineas) for (const i of itemsControlados(l)) if (!l.entregadaEl && azar.rnd() < 0.5) i.estado = "reservado";
    marcarFaltante(b.h, cancelados);
  }

  // 5. Garantías de cobertura (§4.3): al menos una tomada y una en preparación.
  const proximas = borradores.filter((b) => b.grupo === "proxima");
  if (proximas.length && !borradores.some((b) => b.h.estado === "tomada")) {
    const b = proximas.find((x) => x.h.estado === "en_preparacion") ?? proximas[0];
    b.h.estado = "tomada";
    reiniciarItems(b.h);
  }
  if (proximas.length > 1 && !borradores.some((b) => b.h.estado === "en_preparacion")) {
    proximas[proximas.length - 1].h.estado = "en_preparacion";
  }
  // Al menos dos con falta de stock.
  const conFaltante = () =>
    borradores.filter((b) => b.h.lineas.some((l) => l.items.some((i) => i.estado === "faltante"))).length;
  const candidatas = borradores
    .filter((b) => b.h.tipo !== "suite" && (b.h.estado === "en_preparacion" || b.h.estado === "tomada"))
    .sort((a, b) => Number(a.h.estado !== "en_preparacion") - Number(b.h.estado !== "en_preparacion") || a.diasRestantes - b.diasRestantes);
  for (const b of candidatas) {
    if (conFaltante() >= 2) break;
    if (b.h.lineas.some((l) => l.items.some((i) => i.estado === "faltante"))) continue;
    b.h.estado = "en_preparacion";
    marcarFaltante(b.h, cancelados);
  }

  // 6. Bitácora inicial.
  const eventos: EventoNuevo[] = [];
  for (const { h } of borradores) {
    const autor = h.responsableId;
    const nAutor = nombrePersona(autor);
    eventos.push({
      solicitudId: h.id,
      tipo: "creada",
      fecha: instante(h.creadaEl, "08:30"),
      autorId: null,
      texto: "Solicitud creada al recibir el pre-aviso",
      estadoNuevo: "nueva",
    });
    for (const l of h.lineas) {
      if (cancelados.has(l.ingresoId)) {
        eventos.push({
          solicitudId: h.id,
          tipo: "linea_anulada",
          fecha: instante(h.creadaEl, "08:45"),
          autorId: null,
          texto: `Línea anulada: ${l.tecnico.nombre} canceló su ingreso`,
          lineaId: l.id,
        });
      }
    }
    if (h.estado === "anulada" || !h.tomadaEl) continue;
    eventos.push({
      solicitudId: h.id,
      tipo: "tomada",
      fecha: instante(h.tomadaEl, "09:00"),
      autorId: autor,
      texto: `${nAutor} tomó la solicitud`,
      estadoAnterior: "nueva",
      estadoNuevo: "tomada",
    });
    if (h.estado === "tomada") continue;
    eventos.push({
      solicitudId: h.id,
      tipo: "estado_cambiado",
      fecha: instante(h.tomadaEl, "09:10"),
      autorId: autor,
      texto: `${nAutor} empezó a preparar la solicitud`,
      estadoAnterior: "tomada",
      estadoNuevo: "en_preparacion",
    });
    const faltantes = new Map<SkuId, { item: ItemSolicitud; cantidad: number }>();
    for (const l of h.lineas) for (const i of l.items) if (i.estado === "faltante") {
      const f = faltantes.get(i.skuId);
      if (f) f.cantidad += i.cantidad;
      else faltantes.set(i.skuId, { item: i, cantidad: i.cantidad });
    }
    for (const { item, cantidad } of faltantes.values()) {
      const nombre = CATALOGO.find((c) => c.id === item.itemId)!.nombre;
      eventos.push({
        solicitudId: h.id,
        tipo: "faltante_marcado",
        fecha: instante(maxFecha(h.tomadaEl, sumarHabiles(hoy, -1)) as ISODate, "10:00"),
        autorId: autor,
        texto: `${nAutor} marcó falta de stock: ${nombre}${item.talla ? " " + item.talla : ""} (${cantidad})`,
        itemSolicitudId: item.id,
      });
    }
    h.lineas
      .filter((l) => l.entregadaEl)
      .sort((a, b) => (a.entregadaEl as string).localeCompare(b.entregadaEl as string))
      .forEach((l, k) => {
        eventos.push({
          solicitudId: h.id,
          tipo: "linea_entregada",
          fecha: instante(l.entregadaEl as ISODate, `11:${String(k % 60).padStart(2, "0")}`),
          autorId: l.entregadaPorId,
          texto: textoEntrega(h.tipo, nombrePersona(l.entregadaPorId), l.tecnico.nombre),
          lineaId: l.id,
        });
      });
    const ultima = maxFecha(...h.lineas.map((l) => l.entregadaEl));
    if (h.estado === "lista") {
      eventos.push({
        solicitudId: h.id,
        tipo: "estado_cambiado",
        fecha: instante(ultima ?? hoy, "12:00"),
        autorId: autor,
        texto: `${nAutor} marcó la solicitud lista para entrega`,
        estadoAnterior: "en_preparacion",
        estadoNuevo: "lista",
      });
    }
    if (h.estado === "entregada") {
      eventos.push({
        solicitudId: h.id,
        tipo: "estado_cambiado",
        fecha: instante(h.cerradaEl ?? hoy, "12:30"),
        autorId: autor,
        texto: "Solicitud entregada completa",
        estadoAnterior: "en_preparacion",
        estadoNuevo: "entregada",
      });
    }
  }

  return { solicitudes: borradores.map((b) => b.h), eventos };
}

/* ---------- Stock ---------- */

function tallasDe(item: ItemCatalogo): (string | null)[] {
  if (item.tipoTalla === "calzado") return TALLAS_CALZADO.map(String);
  if (item.tipoTalla === "ropa") return [...TALLAS_ROPA];
  return [null];
}

/**
 * Stock inicial por SKU: enBodega = necesario + (0 a 4); uno de cada cuatro SKU con demanda sin
 * apartar queda corto en 1 o 2 unidades (y siempre los declarados faltantes), y a la mitad de los
 * cortos se les asigna una compra en curso de 1 o 2. Se garantizan al menos tres SKU con faltante.
 */
export function generarStock(solicitudes: readonly Solicitud[], azar: Azar, hoy: ISODate): Stock[] {
  const necesario = new Map<SkuId, number>();
  const comprometido = new Map<SkuId, number>();
  const declarados = new Set<SkuId>();
  for (const s of solicitudes) {
    if (!estaAbierta(s.estado)) continue;
    for (const l of s.lineas) {
      if (l.estado === "anulada" || l.estado === "entregada") continue;
      for (const i of l.items) {
        if (i.estado === "entregado") continue;
        necesario.set(i.skuId, (necesario.get(i.skuId) ?? 0) + i.cantidad);
        if (i.estado === "reservado") comprometido.set(i.skuId, (comprometido.get(i.skuId) ?? 0) + i.cantidad);
        if (i.estado === "faltante") declarados.add(i.skuId);
      }
    }
  }

  const skus: { skuId: SkuId; itemId: string; talla: string | null }[] = [];
  for (const item of CATALOGO) {
    if (!item.controlaStock) continue;
    for (const talla of tallasDe(item)) skus.push({ skuId: skuDe(item.id, talla), itemId: item.id, talla });
  }

  const candidatos = skus.filter((s) => (necesario.get(s.skuId) ?? 0) > (comprometido.get(s.skuId) ?? 0));
  const cortos = new Set<SkuId>(declarados);
  candidatos.forEach((s, i) => {
    if (i % 4 === 0) cortos.add(s.skuId);
  });
  for (const s of candidatos) {
    if (cortos.size >= 3) break;
    cortos.add(s.skuId);
  }

  let k = 0;
  return skus.map(({ skuId, itemId, talla }) => {
    const nec = necesario.get(skuId) ?? 0;
    const comp = comprometido.get(skuId) ?? 0;
    let enBodega: number;
    let enCompra = 0;
    if (cortos.has(skuId)) {
      enBodega = Math.max(comp, nec - azar.ri(1, 2));
      if (k++ % 2 === 0) enCompra = azar.ri(1, 2);
    } else {
      enBodega = nec + azar.ri(0, 4);
    }
    return { skuId, itemId, talla, enBodega, enCompra, actualizadoEl: hoy };
  });
}
