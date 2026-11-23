/**
 * Números de referencia del prototipo (ARQUITECTURA.md §11): semilla 20261112, corte 12 nov 2026, sin filtros.
 * Si alguno cambia, el port del generador o de las reglas dejó de ser fiel al prototipo.
 */
import { describe, expect, it } from "vitest";
import { AREAS } from "@/domain/constantes";
import { kpis, statsArea } from "@/domain/metricas";
import { estaAbierta } from "@/domain/solicitudes";
import type { AreaId, EstadoTarea, Ingreso } from "@/domain/types";
import { crearStore } from "../store";

const store = crearStore();
const ingresos = store.ingresos();
const vigentes = ingresos.filter((i) => i.estado !== "cancelado");
const proyecto = (i: Ingreso) => store.contexto.proyectos.find((p) => p.id === i.proyectoId)!.nombre;

describe("paridad con el prototipo: ingresos", () => {
  it("genera 37 ingresos (36 sin el cancelado)", () => {
    expect(ingresos).toHaveLength(37);
    expect(vigentes).toHaveLength(36);
  });

  it("reparte por proyecto como el prototipo", () => {
    const por: Record<string, number> = {};
    for (const i of ingresos) por[proyecto(i)] = (por[proyecto(i)] ?? 0) + 1;
    expect(por).toEqual({ "FTTH Región Norte": 8, "Mantención HFC Centro": 19, "Instalaciones Hogar Sur": 10 });
  });

  it("reparte por estado como el prototipo", () => {
    const por: Record<string, number> = {};
    for (const i of ingresos) por[i.estado] = (por[i.estado] ?? 0) + 1;
    expect(por).toEqual({ preaviso: 4, preparacion: 5, induccion: 7, equipamiento: 1, operativo: 19, cancelado: 1 });
    expect(por.contratado ?? 0).toBe(0);
  });

  it("el cancelado es Valentina Soto", () => {
    expect(ingresos.filter((i) => i.cancelado).map((i) => i.tecnico.nombre)).toEqual(["Valentina Soto"]);
  });

  it("los tres primeros coinciden", () => {
    const tres = ingresos.slice(0, 3).map((i) => [i.tecnico.nombre, proyecto(i), i.tecnico.cargo, i.grupoId, i.estado]);
    expect(tres).toEqual([
      ["Matías Araya", "Instalaciones Hogar Sur", "Técnico de mantención", "g10-12", "operativo"],
      ["Sebastián Cortés", "Instalaciones Hogar Sur", "Técnico de mantención", "g10-12", "operativo"],
      ["Nicolás Reyes", "Mantención HFC Centro", "Técnico de mantención", "g10-12", "operativo"],
    ]);
  });
});

describe("paridad con el prototipo: KPI", () => {
  const k = kpis(ingresos, store.hoy);
  const porId = Object.fromEntries(k.kpis.map((x) => [x.id, x]));

  it("Técnicos en proceso: 17 · 9 aún no ingresan · 8 en terreno", () => {
    expect(porId.enProceso.valor).toBe("17");
    expect(porId.enProceso.bajada).toBe("9 aún no ingresan · 8 en terreno");
  });
  it("Con tareas vencidas: 7 · 10 tareas vencidas en total", () => {
    expect(porId.conVencidas.valor).toBe("7");
    expect(porId.conVencidas.bajada).toBe("10 tareas vencidas en total");
    expect(porId.conVencidas.alerta).toBe(true);
  });
  it("Operativos: 19 de 36", () => {
    expect(porId.operativos.valor).toBe("19");
    expect(porId.operativos.bajada).toBe("de 36 ingresos del período");
  });
  it("Días a operativo: 7,8", () => {
    expect(porId.diasOperativo.valor).toBe("7,8");
  });
  it("Tareas a tiempo: 76% · 294 de 385", () => {
    expect(porId.aTiempo.valor).toBe("76%");
    expect(porId.aTiempo.bajada).toBe("294 de 385 con plazo cumplido");
    expect(k.tareasATiempo).toBe(294);
    expect(k.tareasExigibles).toBe(385);
  });
});

describe("paridad con el prototipo: cumplimiento por área", () => {
  const esperado: Record<AreaId, [number, number, number, number, number]> = {
    rrhh: [23, 32, 72, 0, 0],
    proyectos: [23, 32, 72, 0, 0],
    capacitacion: [118, 133, 89, 0, 6],
    logistica: [45, 74, 61, 6, 4],
    ti: [42, 47, 89, 0, 3],
    flota: [32, 47, 68, 3, 0],
    acreditacion: [11, 20, 55, 1, 0],
  };
  for (const a of AREAS) {
    it(`${a.nombre}: ${esperado[a.id].slice(0, 2).join(" / ")}`, () => {
      const s = statsArea(vigentes, a.id, store.hoy);
      expect([s.onTime, s.vencibles, s.pct, s.venc, s.porVencer]).toEqual(esperado[a.id]);
    });
  }
});

describe("paridad con el prototipo: tareas de Logística", () => {
  const contar = (id: "epp" | "suite" | "herr") => {
    const c: Partial<Record<EstadoTarea, number>> = {};
    for (const i of vigentes) c[i.tareas[id].estado] = (c[i.tareas[id].estado] ?? 0) + 1;
    return c;
  };
  it("epp", () => expect(contar("epp")).toEqual({ ok: 18, tarde: 8, porvencer: 4, vencida: 2, pendiente: 4 }));
  it("suite", () => expect(contar("suite")).toEqual({ ok: 18, tarde: 5, vencida: 4, pendiente: 2, bloqueada: 7 }));
  it("herr", () => expect(contar("herr")).toEqual({ ok: 10, tarde: 10, bloqueada: 16 }));
});

describe("solicitudes de ejemplo", () => {
  const sols = store.solicitudes();
  const abiertas = sols.filter((s) => estaAbierta(s.estado));
  const porTipo = (lista: typeof sols) => ({
    epp: lista.filter((s) => s.tipo === "epp").length,
    suite: lista.filter((s) => s.tipo === "suite").length,
    herramientas: lista.filter((s) => s.tipo === "herramientas").length,
  });

  it("54 solicitudes (18 combinaciones × 3 tipos)", () => expect(sols).toHaveLength(54));
  it("22 abiertas: EPP 6, Suite 8, herramientas 8", () => {
    expect(abiertas).toHaveLength(22);
    expect(porTipo(abiertas)).toEqual({ epp: 6, suite: 8, herramientas: 8 });
  });
  it("3 con entrega parcial: EPP 1, Suite 2", () => {
    const parciales = abiertas.filter((s) => s.contadores.lineasEntregadas > 0);
    expect(parciales).toHaveLength(3);
    expect(porTipo(parciales)).toEqual({ epp: 1, suite: 2, herramientas: 0 });
  });
  it("18 unitarias", () => expect(sols.filter((s) => s.modalidad === "unitaria")).toHaveLength(18));
  it("folios correlativos", () => {
    expect(sols.map((s) => s.folio)).toEqual(sols.map((_, i) => `SOL-${String(i + 1).padStart(4, "0")}`));
  });
  it("cada tarea de Logística cerrada coincide con su línea entregada", () => {
    const porId = new Map(sols.map((s) => [s.id, s]));
    for (const i of ingresos) {
      for (const id of ["epp", "suite", "herr"] as const) {
        const t = i.tareas[id];
        const linea = porId.get(t.solicitudId!)!.lineas.find((l) => l.id === t.lineaId)!;
        expect(linea.ingresoId).toBe(i.id);
        expect(linea.entregadaEl).toBe(i.cancelado ? null : t.cerradaEl);
      }
    }
  });
});
