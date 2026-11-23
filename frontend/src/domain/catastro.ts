/**
 * Catastro de necesidades contra stock (ARQUITECTURA.md §5.4).
 *
 * Por SKU, considerando solicitudes abiertas dentro del filtro:
 *   necesario    = unidades pedidas y aún no entregadas
 *   comprometido = parte de lo necesario ya apartada (ítems "reservado")
 *   enBodega     = unidades físicas, incluidas las apartadas
 *   disponible   = enBodega − comprometido
 *   faltante     = max(0, necesario − enBodega)
 *   aComprar     = max(0, faltante − enCompra)
 */
import { estaAbierta, tallaPorDefinir } from "./solicitudes";
import type { FiltroCatastro } from "../services/api";
import type {
  Catastro,
  DemandaSku,
  FilaCatastro,
  ISODate,
  ItemCatalogo,
  Nivel,
  SkuId,
  Solicitud,
  Stock,
} from "./types";

export function nivelFilaCatastro(f: Pick<FilaCatastro, "aComprar" | "faltante" | "faltanteDeclarado">): Nivel {
  if (f.aComprar > 0) return "crit";
  if (f.faltante > 0 || f.faltanteDeclarado) return "warn";
  return "ok";
}

/** Solicitudes abiertas que entran en el filtro del catastro. */
export function solicitudesDelCatastro(solicitudes: readonly Solicitud[], filtro: FiltroCatastro = {}): Solicitud[] {
  return solicitudes.filter(
    (s) =>
      estaAbierta(s.estado) &&
      (!filtro.proyectoId || s.proyectoId === filtro.proyectoId) &&
      (!filtro.grupoId || s.grupoId === filtro.grupoId) &&
      (!filtro.plazoHasta || s.plazo.fecha <= filtro.plazoHasta),
  );
}

/** Unidades apartadas por SKU en todas las solicitudes abiertas (para validar reservas). */
export function comprometidoPorSku(solicitudes: readonly Solicitud[]): Map<SkuId, number> {
  const m = new Map<SkuId, number>();
  for (const s of solicitudes) {
    if (!estaAbierta(s.estado)) continue;
    for (const l of s.lineas) {
      if (l.estado === "anulada" || l.estado === "entregada") continue;
      for (const i of l.items) if (i.estado === "reservado") m.set(i.skuId, (m.get(i.skuId) ?? 0) + i.cantidad);
    }
  }
  return m;
}

export function construirCatastro(
  solicitudes: readonly Solicitud[],
  stock: readonly Stock[],
  catalogo: readonly ItemCatalogo[],
  filtro: FiltroCatastro,
  hoy: ISODate,
): Catastro {
  const itemPorId = new Map(catalogo.map((c) => [c.id, c]));
  const stockPorSku = new Map(stock.map((s) => [s.skuId, s]));
  interface Acum {
    itemId: string;
    talla: string | null;
    necesario: number;
    comprometido: number;
    faltanteDeclarado: boolean;
    primerPlazo: ISODate | null;
    demanda: Map<string, DemandaSku>;
  }
  const acum = new Map<SkuId, Acum>();

  for (const s of solicitudesDelCatastro(solicitudes, filtro)) {
    for (const l of s.lineas) {
      if (l.estado === "anulada" || l.estado === "entregada") continue;
      for (const i of l.items) {
        if (i.estado === "entregado") continue;
        const item = itemPorId.get(i.itemId);
        if (!item || !item.controlaStock) continue;
        if (tallaPorDefinir(i)) continue; // sin talla en la ficha: aún no es un SKU comprable
        if (filtro.categoria && item.categoria !== filtro.categoria) continue;
        let a = acum.get(i.skuId);
        if (!a) {
          a = { itemId: i.itemId, talla: i.talla, necesario: 0, comprometido: 0, faltanteDeclarado: false, primerPlazo: null, demanda: new Map() };
          acum.set(i.skuId, a);
        }
        a.necesario += i.cantidad;
        if (i.estado === "reservado") a.comprometido += i.cantidad;
        if (i.estado === "faltante") a.faltanteDeclarado = true;
        if (!a.primerPlazo || s.plazo.fecha < a.primerPlazo) a.primerPlazo = s.plazo.fecha;
        let d = a.demanda.get(s.id);
        if (!d) {
          d = { solicitudId: s.id, folio: s.folio, proyectoId: s.proyectoId, grupoId: s.grupoId, plazo: s.plazo.fecha, cantidad: 0, tecnicos: [] };
          a.demanda.set(s.id, d);
        }
        d.cantidad += i.cantidad;
        if (!d.tecnicos.includes(l.tecnico.nombre)) d.tecnicos.push(l.tecnico.nombre);
      }
    }
  }

  const ordenItem = new Map(catalogo.map((c, i) => [c.id, i]));
  const filas: FilaCatastro[] = [];
  for (const [skuId, a] of acum) {
    const item = itemPorId.get(a.itemId) as ItemCatalogo;
    const st = stockPorSku.get(skuId);
    const enBodega = st?.enBodega ?? 0;
    const enCompra = st?.enCompra ?? 0;
    const faltante = Math.max(0, a.necesario - enBodega);
    const aComprar = Math.max(0, faltante - enCompra);
    const base = { aComprar, faltante, faltanteDeclarado: a.faltanteDeclarado };
    filas.push({
      skuId,
      itemId: a.itemId,
      nombre: item.nombre,
      categoria: item.categoria,
      talla: a.talla,
      unidad: item.unidad,
      necesario: a.necesario,
      comprometido: a.comprometido,
      enBodega,
      disponible: enBodega - a.comprometido,
      faltante,
      enCompra,
      aComprar,
      faltanteDeclarado: a.faltanteDeclarado,
      primerPlazo: a.primerPlazo,
      nivel: nivelFilaCatastro(base),
      demanda: [...a.demanda.values()].sort((x, y) => x.plazo.localeCompare(y.plazo) || x.folio.localeCompare(y.folio)),
    });
  }
  filas.sort(
    (x, y) =>
      (ordenItem.get(x.itemId) ?? 0) - (ordenItem.get(y.itemId) ?? 0) ||
      compararTalla(x.talla, y.talla),
  );
  const visibles = filtro.soloConFaltante ? filas.filter((f) => f.faltante > 0 || f.faltanteDeclarado) : filas;
  return {
    corte: hoy,
    filas: visibles,
    totales: {
      skus: visibles.length,
      skusConFaltante: visibles.filter((f) => f.faltante > 0).length,
      unidadesNecesarias: visibles.reduce((s, f) => s + f.necesario, 0),
      unidadesFaltantes: visibles.reduce((s, f) => s + f.faltante, 0),
      unidadesAComprar: visibles.reduce((s, f) => s + f.aComprar, 0),
    },
  };
}

const ORDEN_ROPA = ["XS", "S", "M", "L", "XL", "XXL"];

/** Ordena tallas: números de menor a mayor, ropa S → XXL. */
export function compararTalla(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return -1;
  if (b === null) return 1;
  const na = Number(a), nb = Number(b);
  if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
  const ia = ORDEN_ROPA.indexOf(a), ib = ORDEN_ROPA.indexOf(b);
  if (ia >= 0 && ib >= 0) return ia - ib;
  return a.localeCompare(b);
}
