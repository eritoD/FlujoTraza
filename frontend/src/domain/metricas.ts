/**
 * Métricas de la vista de jefatura. Port de areaStats, level, renderResumen (KPI), renderRules,
 * renderDiasChart, renderResp y copyReminder del prototipo. Funciones puras: reciben la lista
 * de ingresos ya filtrada por la pantalla.
 */
import {
  AREAS,
  AREA_POR_ID,
  MAX_DIAS_OPERATIVO,
  META_CUMPLIMIENTO,
  META_DIAS_OPERATIVO,
  PREAVISO_MINIMO,
  TAREAS,
  UMBRAL_EN_RIESGO,
} from "./constantes";
import { diasHabiles, fmt, fmtDecimal, pct } from "./fechas";
import type {
  AreaId,
  Contexto,
  Grupo,
  GrupoId,
  ISODate,
  Ingreso,
  Nivel,
  PersonaId,
  TareaDef,
  TareaIngreso,
} from "./types";

/* ---------- Cumplimiento por área ---------- */

export interface StatsArea {
  /** Tareas vencidas. */
  venc: number;
  /** Cerradas a tiempo (estado ok). */
  onTime: number;
  /** Exigibles: plazo ≤ hoy, no anuladas y no bloqueadas. */
  vencibles: number;
  porVencer: number;
  /** % a tiempo; null si no hay exigibles. */
  pct: number | null;
  /** Atraso promedio (días hábiles) entre tareas tarde o vencidas. */
  avgLate: number;
}

export function statsArea(lista: readonly Ingreso[], areaId: AreaId, hoy: ISODate): StatsArea {
  let venc = 0, onTime = 0, vencibles = 0, lateSum = 0, lateN = 0, porVencer = 0;
  const defs = TAREAS.filter((d) => d.areaId === areaId);
  for (const t of lista) {
    for (const d of defs) {
      const k = t.tareas[d.id];
      if (k.estado === "anulada") continue;
      if (k.estado === "porvencer") porVencer++;
      if (!(k.plazo <= hoy)) continue;
      if (k.estado === "bloqueada") continue; // atraso atribuible a otra área
      vencibles++;
      if (k.estado === "ok") onTime++;
      if (k.estado === "vencida") venc++;
      if (k.estado === "tarde" || k.estado === "vencida") {
        lateSum += k.atraso;
        lateN++;
      }
    }
  }
  return { venc, onTime, vencibles, porVencer, pct: pct(onTime, vencibles), avgLate: lateN ? lateSum / lateN : 0 };
}

/** Nivel de cumplimiento: ≥ 90 ok · ≥ 75 warn · menor crit · sin datos neutral. */
export function nivel(p: number | null): Nivel {
  return p == null ? "neutral" : p >= META_CUMPLIMIENTO ? "ok" : p >= UMBRAL_EN_RIESGO ? "warn" : "crit";
}

export const TEXTO_NIVEL: Record<Nivel, string> = {
  ok: "Cumple",
  warn: "En riesgo",
  crit: "No cumple",
  neutral: "Sin datos",
};

export function textoNivel(n: Nivel): string {
  return TEXTO_NIVEL[n];
}

/** Variable CSS del color de una barra según nivel (barras por área). */
export function colorNivel(n: Nivel): string {
  return n === "ok" ? "var(--good)" : n === "warn" ? "var(--warn)" : n === "crit" ? "var(--crit)" : "var(--line)";
}

/* ---------- KPI ---------- */

export interface Kpi {
  id: "enProceso" | "conVencidas" | "operativos" | "diasOperativo" | "aTiempo";
  etiqueta: string;
  /** Valor ya formateado ("17", "7,8", "76%", "—"). */
  valor: string;
  bajada: string;
  alerta: boolean;
}

export interface KpisResumen {
  kpis: Kpi[];
  enProceso: number;
  aunNoIngresan: number;
  enTerreno: number;
  conVencidas: number;
  tareasVencidas: number;
  operativos: number;
  vigentes: number;
  promedioDiasOperativo: number | null;
  tareasATiempo: number;
  tareasExigibles: number;
  pctATiempo: number | null;
}

/** Los cinco KPI del Resumen. Recibe los ingresos filtrados (incluido el cancelado si pasa el filtro). */
export function kpis(filtrados: readonly Ingreso[], hoy: ISODate): KpisResumen {
  const live = filtrados.filter((t) => t.estado !== "cancelado");
  const enProceso = live.filter((t) => t.estado !== "operativo");
  const riesgo = enProceso.filter((t) => t.resumen.nVencidas > 0);
  const ops = live.filter((t) => t.estado === "operativo");
  const avg = ops.length ? ops.reduce((s, t) => s + (t.resumen.diasAOperativo ?? 0), 0) / ops.length : null;
  let tv = 0, to = 0;
  for (const a of AREAS) {
    const s = statsArea(live, a.id, hoy);
    tv += s.vencibles;
    to += s.onTime;
  }
  const totVenc = live.reduce((s, t) => s + t.resumen.nVencidas, 0);
  const preD = enProceso.filter((t) => t.resumen.dia < 0).length;
  const p = pct(to, tv);
  const lista: Kpi[] = [
    {
      id: "enProceso",
      etiqueta: "Técnicos en proceso",
      valor: String(enProceso.length),
      bajada: `${preD} aún no ingresan · ${enProceso.length - preD} en terreno`,
      alerta: false,
    },
    {
      id: "conVencidas",
      etiqueta: "Con tareas vencidas",
      valor: String(riesgo.length),
      bajada: `${totVenc} tareas vencidas en total`,
      alerta: riesgo.length > 0,
    },
    {
      id: "operativos",
      etiqueta: "Operativos",
      valor: String(ops.length),
      bajada: `de ${live.length} ingresos del período`,
      alerta: false,
    },
    {
      id: "diasOperativo",
      etiqueta: "Días a operativo",
      valor: avg == null ? "—" : fmtDecimal(avg),
      bajada: `promedio · meta ${META_DIAS_OPERATIVO}, máximo ${MAX_DIAS_OPERATIVO}`,
      alerta: avg != null && avg > MAX_DIAS_OPERATIVO,
    },
    {
      id: "aTiempo",
      etiqueta: "Tareas a tiempo",
      valor: tv ? `${p}%` : "—",
      bajada: `${to} de ${tv} con plazo cumplido`,
      // Igual que el prototipo: sin tareas exigibles (null) también se marca en rojo.
      alerta: (p ?? 0) < UMBRAL_EN_RIESGO,
    },
  ];
  return {
    kpis: lista,
    enProceso: enProceso.length,
    aunNoIngresan: preD,
    enTerreno: enProceso.length - preD,
    conVencidas: riesgo.length,
    tareasVencidas: totVenc,
    operativos: ops.length,
    vigentes: live.length,
    promedioDiasOperativo: avg,
    tareasATiempo: to,
    tareasExigibles: tv,
    pctATiempo: p,
  };
}

/* ---------- Reglas de flujo ---------- */

export interface ReglaFlujo {
  id: "aviso" | "eppAntesCaem" | "caemEnFecha" | "suiteTrasCuenta" | "operativo1" | "operativo2";
  titulo: string;
  descripcion: string;
  cumple: number;
  total: number;
  pct: number | null;
  nivel: Nivel;
}

/** Las seis reglas de "Cumplimiento del flujo". Recibe ingresos vigentes (sin cancelados). */
export function reglasDeFlujo(live: readonly Ingreso[], hoy: ISODate, feriados: readonly ISODate[] = []): ReglaFlujo[] {
  const caemDue = live.filter((t) => t.tareas.caemPr.plazo <= hoy);
  const eppOk = caemDue.filter((t) => t.tareas.epp.cerradaEl && t.tareas.epp.cerradaEl <= t.tareas.caemPr.plazo).length;
  const caemOk = caemDue.filter((t) => t.tareas.caemPr.estado === "ok").length;
  const aviso = live.filter((t) => diasHabiles(t.preAviso, t.diaD, feriados) >= PREAVISO_MINIMO).length;
  const suiteN = live.filter((t) => t.tareas.suite.cerradaEl && t.tareas.cuenta.cerradaEl);
  const suiteOk = suiteN.filter(
    (t) => diasHabiles(t.tareas.cuenta.cerradaEl as ISODate, t.tareas.suite.cerradaEl as ISODate, feriados) <= 1,
  ).length;
  const op = (t: Ingreso) => t.estado === "operativo";
  const dias = (t: Ingreso) => t.resumen.diasAOperativo ?? 0;
  const w1 = live.filter((t) => op(t) || t.resumen.dia > META_DIAS_OPERATIVO);
  const w1ok = w1.filter((t) => op(t) && dias(t) <= META_DIAS_OPERATIVO).length;
  const w2 = live.filter((t) => op(t) || t.resumen.dia > MAX_DIAS_OPERATIVO);
  const w2ok = w2.filter((t) => op(t) && dias(t) <= MAX_DIAS_OPERATIVO).length;
  const R: [ReglaFlujo["id"], string, string, number, number][] = [
    ["aviso", "Aviso con anticipación", "Pre-aviso al menos 3 días hábiles antes del Día D", aviso, live.length],
    ["eppAntesCaem", "EPP antes del CAEM práctico", "Logística entrega EPP antes de la fecha del práctico", eppOk, caemDue.length],
    ["caemEnFecha", "CAEM práctico en D+4", "El curso práctico se realiza en la fecha planificada", caemOk, caemDue.length],
    ["suiteTrasCuenta", "Cuenta Suite tras cuenta TI", "Logística crea Suite a más tardar 1 día después de TI", suiteOk, suiteN.length],
    ["operativo1", "Operativo en 1 semana", "Técnico con todo entregado a más tardar en D+5", w1ok, w1.length],
    ["operativo2", "Operativo en 2 semanas", "Plazo máximo aceptado: D+10", w2ok, w2.length],
  ];
  return R.map(([id, titulo, descripcion, cumple, total]) => {
    const p = pct(cumple, total);
    return { id, titulo, descripcion, cumple, total, pct: p, nivel: nivel(p) };
  });
}

/* ---------- Días hábiles a operativo por grupo ---------- */

export interface DiasGrupo {
  grupo: Grupo;
  tecnicos: number;
  operativos: number;
  /** Promedio de días hábiles a operativo; null si ninguno está operativo. */
  promedio: number | null;
  maximo: number | null;
}

/**
 * Filas del gráfico "Días hábiles hasta quedar operativo". Recibe ingresos vigentes ya filtrados;
 * `grupoFiltro` reproduce el filtro de grupo del prototipo. Omite grupos sin técnicos.
 */
export function diasPorGrupo(live: readonly Ingreso[], grupos: readonly Grupo[], grupoFiltro: GrupoId | "" = ""): DiasGrupo[] {
  return grupos
    .filter((g) => !grupoFiltro || g.id === grupoFiltro)
    .map((g) => {
      const m = live.filter((t) => t.grupoId === g.id);
      const ops = m.filter((t) => t.estado === "operativo");
      const d = ops.map((t) => t.resumen.diasAOperativo ?? 0);
      return {
        grupo: g,
        tecnicos: m.length,
        operativos: ops.length,
        promedio: ops.length ? d.reduce((s, x) => s + x, 0) / ops.length : null,
        maximo: ops.length ? Math.max(...d) : null,
      };
    })
    .filter((r) => r.tecnicos > 0);
}

/* ---------- Pendientes por responsable ---------- */

export interface ItemPendiente {
  ingreso: Ingreso;
  def: TareaDef;
  tarea: TareaIngreso;
}

export interface FilaPendientes {
  responsableId: PersonaId;
  responsable: string;
  /** true para "Jefatura de proyecto": el recordatorio saluda a "equipo". */
  generica: boolean;
  areaId: AreaId;
  area: string;
  items: ItemPendiente[];
  vencidas: number;
  porVencer: number;
  mayorAtraso: number;
  /** Nombres únicos, en orden de aparición. */
  tecnicos: string[];
}

/** Tareas vencidas o por vencer agrupadas por responsable y área, ordenadas por atraso. */
export function pendientesPorResponsable(live: readonly Ingreso[], ctx: Contexto): FilaPendientes[] {
  const por = new Map<string, { responsableId: PersonaId; areaId: AreaId; items: ItemPendiente[] }>();
  for (const t of live) {
    for (const d of TAREAS) {
      const k = t.tareas[d.id];
      if (k.estado !== "vencida" && k.estado !== "porvencer") continue;
      const clave = k.responsableId + "|" + d.areaId;
      let g = por.get(clave);
      if (!g) {
        g = { responsableId: k.responsableId, areaId: d.areaId, items: [] };
        por.set(clave, g);
      }
      g.items.push({ ingreso: t, def: d, tarea: k });
    }
  }
  return [...por.values()]
    .map((r) => {
      const persona = ctx.personas.find((p) => p.id === r.responsableId);
      return {
        responsableId: r.responsableId,
        responsable: persona?.nombre ?? r.responsableId,
        generica: Boolean(persona?.generica),
        areaId: r.areaId,
        area: AREA_POR_ID[r.areaId].nombre,
        items: r.items,
        vencidas: r.items.filter((i) => i.tarea.estado === "vencida").length,
        porVencer: r.items.filter((i) => i.tarea.estado === "porvencer").length,
        mayorAtraso: Math.max(0, ...r.items.map((i) => i.tarea.atraso)),
        tecnicos: [...new Set(r.items.map((i) => i.ingreso.tecnico.nombre))],
      };
    })
    .sort((a, b) => b.vencidas - a.vencidas || b.mayorAtraso - a.mayorAtraso || b.porVencer - a.porVencer);
}

/** Texto de "Copiar recordatorio" (copyReminder del prototipo). */
export function textoRecordatorio(fila: FilaPendientes, ctx: Contexto): string {
  const saludo = fila.generica ? "equipo" : fila.responsable.split(" ")[0];
  const nombreGrupo = (id: GrupoId) => ctx.grupos.find((g) => g.id === id)?.nombre ?? id;
  const nombreProyecto = (id: string) => ctx.proyectos.find((p) => p.id === id)?.nombre ?? id;
  const lineas = [...fila.items]
    .sort((a, b) => b.tarea.atraso - a.tarea.atraso)
    .map((it) => {
      const k = it.tarea;
      const base = `• ${it.def.nombre} – ${it.ingreso.tecnico.nombre} (${nombreGrupo(it.ingreso.grupoId)}, ${nombreProyecto(it.ingreso.proyectoId)}): `;
      return (
        base +
        (k.estado === "vencida"
          ? `vencida desde el ${fmt(k.plazo)}, ${k.atraso} día${k.atraso > 1 ? "s" : ""} hábil${k.atraso > 1 ? "es" : ""} de atraso`
          : `vence el ${fmt(k.plazo)}`)
      );
    });
  return `Hola ${saludo}:\n\nAl ${fmt(ctx.hoy)} tenemos estas tareas de ${fila.area} pendientes para los nuevos ingresos:\n\n${lineas.join("\n")}\n\n¿Me confirmas fecha de cierre para cada una? Gracias.`;
}
