import { describe, expect, it } from "vitest";
import { TAREAS } from "../constantes";
import { sumarHabiles } from "../fechas";
import { calcularEstadoTarea, derivarIngreso, textoDia, type IngresoHechos, type TareaHechos } from "../reglasIngreso";
import type { TareaDefId } from "../types";

const HOY = "2026-11-12";

function ingreso(diaD: string, cerradas: Partial<Record<TareaDefId, string>>, cancelado = false): IngresoHechos {
  const tareas = {} as Record<TareaDefId, TareaHechos>;
  for (const d of TAREAS) {
    tareas[d.id] = { defId: d.id, areaId: d.areaId, responsableId: "x", plazo: sumarHabiles(diaD, d.offset), cerradaEl: cerradas[d.id] ?? null };
  }
  return {
    id: "i1", tecnico: { id: "t1", nombre: "Prueba", cargo: "Técnico instalador", tallas: { calzado: 42, ropa: "L" } },
    proyectoId: "p", grupoId: "g", diaD, preAviso: sumarHabiles(diaD, -5), cancelado, tareas,
  };
}

describe("estado de tarea", () => {
  it("anulada si el ingreso está cancelado", () => {
    const h = ingreso("2026-11-16", {}, true);
    expect(calcularEstadoTarea("contrato", h.tareas, true, HOY).estado).toBe("anulada");
  });
  it("ok y tarde según atraso de cierre", () => {
    const h = ingreso("2026-11-16", { contrato: "2026-11-11", asig: "2026-11-12" });
    expect(calcularEstadoTarea("contrato", h.tareas, false, HOY)).toEqual({ estado: "ok", atraso: 0, bloqueadaPor: [] });
    expect(calcularEstadoTarea("asig", h.tareas, false, HOY)).toEqual({ estado: "tarde", atraso: 1, bloqueadaPor: [] });
  });
  it("bloqueada por dependencia, con atraso si el plazo pasó", () => {
    const h = ingreso("2026-11-09", {});
    const r = calcularEstadoTarea("suite", h.tareas, false, HOY);
    expect(r.estado).toBe("bloqueada");
    expect(r.bloqueadaPor).toEqual(["cuenta"]);
    expect(r.atraso).toBe(3);
  });
  it("vencida, por vencer (hoy o mañana) y pendiente", () => {
    const h = ingreso("2026-11-16", {});
    expect(calcularEstadoTarea("agenda", h.tareas, false, HOY).estado).toBe("vencida"); // plazo 11 nov
    expect(calcularEstadoTarea("epp", h.tareas, false, HOY).estado).toBe("porvencer"); // plazo 13 nov
    expect(calcularEstadoTarea("reserva", h.tareas, false, HOY).estado).toBe("pendiente"); // plazo 18 nov
  });
});

describe("estado del ingreso y resumen", () => {
  it("preaviso sin contrato", () => {
    expect(derivarIngreso(ingreso("2026-11-23", {}), HOY).estado).toBe("preaviso");
  });
  it("contratado vs preparación antes del Día D", () => {
    expect(derivarIngreso(ingreso("2026-11-23", { contrato: "2026-11-10" }), HOY).estado).toBe("contratado");
    expect(derivarIngreso(ingreso("2026-11-23", { contrato: "2026-11-10", asig: "2026-11-11" }), HOY).estado).toBe("preparacion");
  });
  it("inducción, equipamiento y operativo", () => {
    expect(derivarIngreso(ingreso("2026-11-09", { contrato: "2026-11-03" }), HOY).estado).toBe("induccion");
    const casi = ingreso("2026-10-12", { contrato: "2026-10-07", caemPr: "2026-10-16" });
    expect(derivarIngreso(casi, HOY).estado).toBe("equipamiento");
    const todas = Object.fromEntries(TAREAS.map((d) => [d.id, sumarHabiles("2026-10-12", Math.max(d.offset, 0))]));
    const op = derivarIngreso(ingreso("2026-10-12", todas), HOY);
    expect(op.estado).toBe("operativo");
    expect(op.resumen.diasAOperativo).toBe(5);
    expect(op.resumen.semaforo).toBeNull();
    expect(textoDia(op)).toBe("Operativo en D+5");
  });
  it("semáforo crit con vencidas", () => {
    const i = derivarIngreso(ingreso("2026-11-16", {}), HOY);
    expect(i.resumen.nVencidas).toBeGreaterThan(0);
    expect(i.resumen.semaforo).toBe("crit");
    expect(i.resumen.dia).toBe(-2);
    expect(textoDia(i)).toBe("Ingresa en 2 d");
  });
});
