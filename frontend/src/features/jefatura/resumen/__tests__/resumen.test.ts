/**
 * Port del Resumen: con los datos del mock y sin filtros, cada bloque muestra los números de
 * referencia del prototipo (ARQUITECTURA.md §11). Se renderiza a HTML estático (sin DOM).
 */
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ToastProvider } from "@/components/Toast";
import { diasPorGrupo, kpis, pendientesPorResponsable, reglasDeFlujo } from "@/domain/metricas";
import { crearStore } from "@/services/mock/store";
import { BarraEstados, contarEstados } from "../BarraEstados";
import { CumplimientoAreas } from "../CumplimientoAreas";
import { GraficoDias, maximoEje, textoGrupo } from "../GraficoDias";
import { Kpis } from "../Kpis";
import { PendientesResponsable, textoAfectados } from "../PendientesResponsable";
import { ReglasFlujo } from "../ReglasFlujo";

const store = crearStore();
const ctx = store.contexto;
const todos = store.ingresos();
const live = todos.filter((t) => t.estado !== "cancelado");
const html = (el: ReactElement) => renderToStaticMarkup(el);
const nada = () => {};

/** Texto visible sin etiquetas, para buscar valores. */
const texto = (s: string) => s.replace(/(<[^>]+>)+/g, "|");

describe("Resumen: KPI", () => {
  it("muestra los cinco valores de referencia", () => {
    const h = texto(html(createElement(Kpis, { kpis: kpis(todos, ctx.hoy).kpis })));
    for (const v of [
      "Técnicos en proceso|17|9 aún no ingresan · 8 en terreno",
      "Con tareas vencidas|7|10 tareas vencidas en total",
      "Operativos|19|de 36 ingresos del período",
      "Días a operativo|7,8|promedio · meta 5, máximo 10",
      "Tareas a tiempo|76%|294 de 385 con plazo cumplido",
    ]) {
      expect(h).toContain(v);
    }
  });

  it("marca en rojo solo los KPI en alerta", () => {
    const h = html(createElement(Kpis, { kpis: kpis(todos, ctx.hoy).kpis }));
    expect(h.match(/class="kpi alert"/g)).toHaveLength(1);
  });
});

describe("Resumen: barra de estados", () => {
  it("cuenta por estado como el prototipo", () => {
    const n = Object.fromEntries(contarEstados(todos).map((c) => [c.estado.nombre, c.n]));
    expect(n).toEqual({
      "Pre-aviso": 4,
      Contratado: 0,
      "En preparación": 5,
      "En inducción": 7,
      Equipamiento: 1,
      Operativo: 19,
      Cancelado: 1,
    });
  });

  it("omite segmentos vacíos y arma el tooltip con porcentaje", () => {
    const h = html(createElement(BarraEstados, { base: todos, onElegir: nada }));
    expect(h).toContain('data-tip="Operativo: 19 técnicos (51%)"');
    expect(h).toContain('data-tip="Equipamiento: 1 técnico (3%)"');
    expect(h).not.toContain('data-tip="Contratado');
    // Siete botones en la leyenda, incluido el estado sin técnicos.
    expect(h.match(/<button/g)).toHaveLength(7);
  });
});

describe("Resumen: cumplimiento por área", () => {
  it("muestra porcentajes y vencidas de referencia", () => {
    const h = html(createElement(CumplimientoAreas, { live, hoy: ctx.hoy, onElegirArea: nada }));
    const pcts = [...h.matchAll(/class="r num[^"]*">(\d+%|—)</g)].map((m) => m[1]);
    expect(pcts).toEqual(["72%", "72%", "89%", "61%", "89%", "68%", "55%"]);
    const venc = [...h.matchAll(/data-area="([a-z]+)">(\d+)</g)].map((m) => `${m[1]}:${m[2]}`);
    expect(venc).toEqual(["logistica:6", "flota:3", "acreditacion:1"]);
    expect(h).toContain("Logística\n45 de 74 tareas a tiempo\n6 vencidas · 4 por vencer\nAtraso promedio:");
  });
});

describe("Resumen: reglas del flujo", () => {
  it("muestra las seis reglas", () => {
    const reglas = reglasDeFlujo(live, ctx.hoy);
    const h = html(createElement(ReglasFlujo, { reglas }));
    expect(h.match(/class="rule"/g)).toHaveLength(6);
    for (const r of reglas) expect(h).toContain(r.total ? `${r.cumple}/${r.total}` : "—");
  });
});

describe("Resumen: gráfico de días a operativo", () => {
  it("dibuja un grupo por columna con las líneas de meta y máximo", () => {
    const filas = diasPorGrupo(live, ctx.grupos);
    const h = html(createElement(GraficoDias, { filas }));
    expect(h).toContain("Meta D+5");
    expect(h).toContain("Máximo D+10");
    expect(h.match(/class="hit"/g)).toHaveLength(filas.length);
    expect(maximoEje(filas)).toBeGreaterThanOrEqual(12);
  });

  it("reacciona al filtro de grupo", () => {
    const g = ctx.grupos[0];
    const filas = diasPorGrupo(live, ctx.grupos, g.id);
    expect(filas.map((f) => f.grupo.id)).toEqual([g.id]);
    expect(textoGrupo(filas[0])).toMatch(new RegExp(`^${g.nombre}\\n`));
  });

  it("sin técnicos muestra el texto vacío", () => {
    expect(html(createElement(GraficoDias, { filas: [] }))).toContain("Sin técnicos para los filtros elegidos.");
  });
});

describe("Resumen: pendientes por responsable", () => {
  const filas = pendientesPorResponsable(live, ctx);

  it("lista una fila por responsable y área con su botón de recordatorio", () => {
    const h = html(createElement(ToastProvider, null, createElement(PendientesResponsable, { filas, contexto: ctx })));
    expect(h.match(/Copiar recordatorio/g)).toHaveLength(filas.length);
    expect(filas.length).toBeGreaterThan(0);
  });

  it("arma el tooltip de técnicos afectados como el prototipo", () => {
    const t = textoAfectados(filas[0]);
    expect(t.split("\n")).toHaveLength(filas[0].items.length);
    expect(t).toMatch(/ · (vencida hace \d+ d|vence \d+ [a-z]+)/);
  });

  it("sin pendientes muestra el texto vacío", () => {
    const h = html(createElement(ToastProvider, null, createElement(PendientesResponsable, { filas: [], contexto: ctx })));
    expect(h).toContain("No hay tareas vencidas ni por vencer con los filtros actuales.");
  });
});
