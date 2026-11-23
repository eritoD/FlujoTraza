/** Métricas sobre los datos de ejemplo: números y textos del prototipo (§11). */
import { describe, expect, it } from "vitest";
import { crearStore } from "../../services/mock/store";
import { filtrarIngresos, FILTROS_VACIOS, textoFiltrosActivos } from "../filtros";
import { diasPorGrupo, kpis, nivel, pendientesPorResponsable, reglasDeFlujo, textoNivel, textoRecordatorio } from "../metricas";

const store = crearStore();
const ctx = store.contexto;
const todos = store.ingresos();
const live = todos.filter((i) => i.estado !== "cancelado");

describe("metricas", () => {
  it("nivel y texto", () => {
    expect([nivel(90), nivel(89), nivel(75), nivel(74), nivel(null)]).toEqual(["ok", "warn", "warn", "crit", "neutral"]);
    expect(textoNivel("warn")).toBe("En riesgo");
  });
  it("KPI sin filtros", () => {
    const k = kpis(todos, ctx.hoy);
    expect(k.kpis.map((x) => x.valor)).toEqual(["17", "7", "19", "7,8", "76%"]);
  });
  it("seis reglas de flujo con totales coherentes", () => {
    const r = reglasDeFlujo(live, ctx.hoy);
    expect(r).toHaveLength(6);
    expect(r[0].total).toBe(36);
    for (const x of r) expect(x.cumple).toBeLessThanOrEqual(x.total);
  });
  it("días por grupo: siete grupos y filtro de grupo", () => {
    expect(diasPorGrupo(live, ctx.grupos)).toHaveLength(7);
    expect(diasPorGrupo(live, ctx.grupos, "g10-12")).toHaveLength(1);
    const ops = diasPorGrupo(live, ctx.grupos).reduce((s, r) => s + r.operativos, 0);
    expect(ops).toBe(19);
  });
  it("pendientes por responsable ordenados y recordatorio", () => {
    const filas = pendientesPorResponsable(live, ctx);
    expect(filas.length).toBeGreaterThan(0);
    for (let i = 1; i < filas.length; i++) expect(filas[i - 1].vencidas).toBeGreaterThanOrEqual(filas[i].vencidas);
    const total = filas.reduce((s, f) => s + f.vencidas, 0);
    expect(total).toBe(10);
    const txt = textoRecordatorio(filas[0], ctx);
    expect(txt.startsWith(`Hola ${filas[0].responsable.split(" ")[0]}:\n\nAl 12 nov tenemos estas tareas de ${filas[0].area}`)).toBe(true);
    expect(txt.endsWith("¿Me confirmas fecha de cierre para cada una? Gracias.")).toBe(true);
  });
  it("filtros y texto de filtros activos", () => {
    expect(textoFiltrosActivos(FILTROS_VACIOS, 37, ctx)).toBe("37 técnicos");
    const f = { ...FILTROS_VACIOS, proyectoId: "ftth-norte", estado: "riesgo" as const };
    const n = filtrarIngresos(todos, f).length;
    expect(textoFiltrosActivos(f, n, ctx)).toBe(`Filtrado por: FTTH Región Norte · Con tareas vencidas — ${n} técnico${n === 1 ? "" : "s"}`);
    const q = { ...FILTROS_VACIOS, q: "matías" };
    expect(filtrarIngresos(todos, q).map((i) => i.tecnico.nombre)).toEqual(["Matías Araya"]);
    expect(textoFiltrosActivos(q, 1, ctx)).toBe("Filtrado por: “matías” — 1 técnico");
    const est = { ...FILTROS_VACIOS, estado: "operativo" as const };
    expect(filtrarIngresos(todos, est)).toHaveLength(19);
    expect(filtrarIngresos(todos, est, { ignorarEstado: true })).toHaveLength(37);
    const area = { ...FILTROS_VACIOS, areaId: "logistica" as const };
    expect(filtrarIngresos(todos, area).length).toBeGreaterThan(0);
  });
});
