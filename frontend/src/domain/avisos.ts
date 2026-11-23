/**
 * Avisos a la jefatura y resumen del bloque "Solicitudes a Logística" (ARQUITECTURA.md §6).
 * Se derivan del estado vigente; no se almacenan.
 */
import {
  TIPO_SOLICITUD,
  UMBRAL_FALTA_STOCK_CRITICO,
  UMBRAL_POR_VENCER,
  UMBRAL_SIN_TOMAR_DIAS,
} from "./constantes";
import { diasHabiles, fmt, sumarHabiles } from "./fechas";
import { compararTalla } from "./catastro";
import { concordar, estaAbierta, verboVencer } from "./solicitudes";
import type { FiltroAvisos, FiltroResumenLogistica } from "../services/api";
import type {
  Aviso,
  Contexto,
  EstadoSolicitud,
  ISODate,
  Ingreso,
  IngresoId,
  ResumenLogistica,
  Solicitud,
} from "./types";

function plural(n: number, s: string, p: string): string {
  return n === 1 ? s : p;
}

/** "Ingreso 16 nov · FTTH Región Norte · 3 técnicos · límite 13 nov". */
function detalleSolicitud(s: Solicitud, ctx: Pick<Contexto, "grupos" | "proyectos">): string {
  const grupo = ctx.grupos.find((g) => g.id === s.grupoId)?.nombre ?? s.grupoId;
  const proyecto = ctx.proyectos.find((p) => p.id === s.proyectoId)?.nombre ?? s.proyectoId;
  const n = s.contadores.lineas;
  return `${grupo} · ${proyecto} · ${n} ${plural(n, "técnico", "técnicos")} · límite ${fmt(s.plazo.fecha)}`;
}

function ingresosDe(s: Solicitud): IngresoId[] {
  return s.lineas.filter((l) => l.estado !== "anulada").map((l) => l.ingresoId);
}

/**
 * Avisos vigentes. Por solicitud abierta, como máximo un aviso de plazo (atrasada → sin tomar →
 * por vencer) más los independientes (falta de stock, EPP en riesgo para el CAEM práctico).
 * Orden: crit primero, luego plazo más cercano.
 */
export function derivarAvisos(
  solicitudes: readonly Solicitud[],
  ingresos: ReadonlyMap<IngresoId, Ingreso>,
  ctx: Pick<Contexto, "grupos" | "proyectos" | "catalogo" | "hoy" | "feriados">,
  filtro: FiltroAvisos = {},
): Aviso[] {
  const { hoy, feriados } = ctx;
  const avisos: (Aviso & { _plazo: ISODate })[] = [];

  for (const s of solicitudes) {
    if (!estaAbierta(s.estado)) continue;
    if (filtro.proyectoId && s.proyectoId !== filtro.proyectoId) continue;
    if (filtro.grupoId && s.grupoId !== filtro.grupoId) continue;
    const nombre = TIPO_SOLICITUD[s.tipo].nombre;
    const dr = s.plazo.diasRestantes;
    const comun = {
      solicitudId: s.id,
      folio: s.folio,
      proyectoId: s.proyectoId,
      grupoId: s.grupoId,
      ingresoIds: ingresosDe(s),
      detalle: detalleSolicitud(s, ctx),
      _plazo: s.plazo.fecha,
    };

    // Aviso de plazo (uno como máximo).
    if (!s.enEspera) {
      const enBandeja = diasHabiles(s.creadaEl, hoy, feriados);
      if (dr < 0) {
        const n = -dr;
        avisos.push({
          ...comun,
          id: `solicitud_atrasada:${s.id}`,
          tipo: "solicitud_atrasada",
          nivel: "crit",
          titulo: `${nombre} ${concordar(s.tipo, "atrasad")} ${n} ${plural(n, "día", "días")}` + (s.estado === "nueva" ? " y sin tomar" : ""),
          desde: sumarHabiles(s.plazo.fecha, 1, feriados),
        });
      } else if (s.estado === "nueva" && (enBandeja >= UMBRAL_SIN_TOMAR_DIAS || dr <= UMBRAL_SIN_TOMAR_DIAS)) {
        avisos.push({
          ...comun,
          id: `solicitud_sin_tomar:${s.id}`,
          tipo: "solicitud_sin_tomar",
          nivel: "warn",
          titulo:
            dr === 0
              ? `${nombre} sin tomar, ${verboVencer(s.tipo)} hoy`
              : `${nombre} sin tomar a ${dr} ${plural(dr, "día", "días")} del plazo`,
          desde: dr <= UMBRAL_SIN_TOMAR_DIAS && enBandeja < UMBRAL_SIN_TOMAR_DIAS
            ? sumarHabiles(s.plazo.fecha, -UMBRAL_SIN_TOMAR_DIAS, feriados)
            : sumarHabiles(s.creadaEl, UMBRAL_SIN_TOMAR_DIAS, feriados),
        });
      } else if (s.estado !== "nueva" && dr <= UMBRAL_POR_VENCER) {
        avisos.push({
          ...comun,
          id: `solicitud_por_vencer:${s.id}`,
          tipo: "solicitud_por_vencer",
          nivel: "warn",
          titulo: `${nombre} ${verboVencer(s.tipo)} ${dr === 0 ? "hoy" : "mañana"}`,
          desde: sumarHabiles(s.plazo.fecha, -UMBRAL_POR_VENCER, feriados),
        });
      }
    }

    // Falta de stock.
    if (s.faltaStock) {
      const porSku = new Map<string, { nombre: string; talla: string | null; cantidad: number }>();
      for (const l of s.lineas) {
        if (l.estado === "anulada") continue;
        for (const i of l.items) {
          if (i.estado !== "faltante") continue;
          const item = ctx.catalogo.find((c) => c.id === i.itemId);
          const prev = porSku.get(i.skuId);
          if (prev) prev.cantidad += i.cantidad;
          else porSku.set(i.skuId, { nombre: (item?.nombre ?? i.itemId).toLowerCase(), talla: i.talla, cantidad: i.cantidad });
        }
      }
      const lista = [...porSku.values()].sort((a, b) => a.nombre.localeCompare(b.nombre) || compararTalla(a.talla, b.talla));
      const primero = lista[0];
      const resto = lista.length - 1;
      avisos.push({
        ...comun,
        id: `falta_stock:${s.id}`,
        tipo: "falta_stock",
        nivel: dr <= UMBRAL_FALTA_STOCK_CRITICO ? "crit" : "warn",
        titulo:
          `Falta stock: ${primero.nombre}${primero.talla ? " " + primero.talla : ""} (${primero.cantidad})` +
          (resto > 0 ? ` y ${resto} ${plural(resto, "ítem más", "ítems más")}` : ""),
        desde: hoy,
      });
    }

    // EPP en riesgo para el CAEM práctico.
    if (s.tipo === "epp") {
      const enRiesgo = s.lineas.filter((l) => {
        if (l.estado === "anulada" || l.estado === "entregada") return false;
        const caem = ingresos.get(l.ingresoId)?.tareas.caemPr;
        return Boolean(caem && !caem.cerradaEl && diasHabiles(hoy, caem.plazo, feriados) <= 1);
      });
      if (enRiesgo.length) {
        const caem = ingresos.get(enRiesgo[0].ingresoId)!.tareas.caemPr;
        const n = enRiesgo.length;
        avisos.push({
          ...comun,
          id: `epp_en_riesgo_caem:${s.id}`,
          tipo: "epp_en_riesgo_caem",
          nivel: "crit",
          titulo: `${n} ${plural(n, "técnico", "técnicos")} sin EPP para el CAEM práctico del ${fmt(caem.plazo)}`,
          ingresoIds: enRiesgo.map((l) => l.ingresoId),
          desde: sumarHabiles(caem.plazo, -1, feriados),
        });
      }
    }
  }

  const filtrados = filtro.tipos?.length ? avisos.filter((a) => filtro.tipos!.includes(a.tipo)) : avisos;
  return filtrados
    .sort(
      (a, b) =>
        (a.nivel === "crit" ? 0 : 1) - (b.nivel === "crit" ? 0 : 1) ||
        a._plazo.localeCompare(b._plazo) ||
        a.folio.localeCompare(b.folio) ||
        a.tipo.localeCompare(b.tipo),
    )
    .map(({ _plazo: _omitido, ...aviso }) => aviso);
}

/** Indicadores del bloque "Solicitudes a Logística". `unidadesAComprar` viene del catastro con el mismo filtro. */
export function resumenLogistica(
  solicitudes: readonly Solicitud[],
  unidadesAComprar: number,
  filtro: FiltroResumenLogistica = {},
): ResumenLogistica {
  const porEstado: Record<EstadoSolicitud, number> = {
    nueva: 0, tomada: 0, en_preparacion: 0, lista: 0, entregada: 0, anulada: 0,
  };
  let abiertas = 0, sinTomar = 0, atrasadas = 0, porVencer = 0, conFaltaStock = 0, enEspera = 0;
  for (const s of solicitudes) {
    if (filtro.proyectoId && s.proyectoId !== filtro.proyectoId) continue;
    if (filtro.grupoId && s.grupoId !== filtro.grupoId) continue;
    porEstado[s.estado]++;
    if (!estaAbierta(s.estado)) continue;
    abiertas++;
    if (s.estado === "nueva") sinTomar++;
    if (s.faltaStock) conFaltaStock++;
    if (s.enEspera) {
      enEspera++;
      continue;
    }
    if (s.plazo.diasRestantes < 0) atrasadas++;
    else if (s.plazo.diasRestantes <= UMBRAL_POR_VENCER) porVencer++;
  }
  return { abiertas, sinTomar, atrasadas, porVencer, conFaltaStock, enEspera, unidadesAComprar, porEstado };
}
