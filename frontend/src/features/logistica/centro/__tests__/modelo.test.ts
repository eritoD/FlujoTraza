import { describe, expect, it } from "vitest";
import { crearStore } from "@/services/mock/store";
import type { Ingreso, SesionCurso, Solicitud } from "@/domain/types";
import { accionFrente, filasTecnicos, momentoCurso, tiemposReales } from "../modelo";

function escenario() {
  const store = crearStore();
  const ingreso = structuredClone(store.ingresos().find(i => !i.cancelado)!);
  const solicitudes = structuredClone(store.solicitudes().filter(s => s.lineas.some(l => l.ingresoId === ingreso.id)));
  for (const s of solicitudes) {
    s.estado = "nueva";
    s.creadaEl = "2026-11-09";
    s.lineas = s.lineas.filter(l => l.ingresoId === ingreso.id);
    for (const l of s.lineas) {
      l.estado = "pendiente";
      l.entregadaEl = null;
      l.bloqueadaPor = [];
      l.items.forEach(i => { i.estado = "pendiente"; });
    }
  }
  return { store, ingreso, solicitudes };
}
function sesion(i: Ingreso, modalidad: "online" | "presencial", fecha: string, estado: "inscrito" | "asistio" | "ausente" | "reprogramado" = "inscrito"): SesionCurso {
  return { id: "sesion", cursoId: modalidad === "online" ? "caemOn" : "caemPr", grupoId: i.grupoId, modalidad, fecha, horaInicio: "09:00", horaFin: "18:00", lugar: "Sala", encargadoId: "persona", cupo: 10, inscritos: [{ ingresoId: i.id, estado }] };
}

describe("preparación paralela a cursos", () => {
  it("online habilita EPP; el día presencial habilita materiales sin esperar aprobación", () => {
    const { ingreso, solicitudes } = escenario();
    const fila = filasTecnicos([ingreso], solicitudes)[0];
    const online = sesion(ingreso, "online", "2026-11-10");
    const presencial = sesion(ingreso, "presencial", "2026-11-12");
    expect(accionFrente(fila, "epp", [online, presencial], "2026-11-10")).toBe("Preparar EPP");
    expect(accionFrente(fila, "herramientas", [online, presencial], "2026-11-10")).toBeNull();
    expect(accionFrente(fila, "herramientas", [online, presencial], "2026-11-12")).toBe("Preparar materiales");
    fila.frentes.herramientas!.linea.bloqueadaPor = ["caemPr"];
    expect(accionFrente(fila, "herramientas", [presencial], "2026-11-12")).toBe("Preparar materiales");
    fila.frentes.herramientas!.estado = "lista";
    expect(accionFrente(fila, "herramientas", [presencial], "2026-11-12")).toBeNull();
    fila.frentes.herramientas!.linea.bloqueadaPor = [];
    expect(accionFrente(fila, "herramientas", [presencial], "2026-11-12")).toBe("Entregar");
  });
  it("no infiere asistencia de una citación vencida, ausencia o reprogramación", () => {
    const { ingreso } = escenario();
    for (const estado of ["inscrito", "ausente", "reprogramado"] as const) {
      expect(momentoCurso(ingreso, [sesion(ingreso, "presencial", "2026-11-11", estado)], "2026-11-12").tipo).toBe("pendiente");
    }
    expect(momentoCurso(ingreso, [sesion(ingreso, "presencial", "2026-11-11", "asistio")], "2026-11-12").tipo).toBe("presencial");
    expect(momentoCurso(ingreso, [sesion(ingreso, "online", "2026-11-13")], "2026-11-12").tipo).toBe("pendiente");
  });
  it("Suite solo se ofrece cuando TI cerró la cuenta y nunca tras la entrega", () => {
    const { ingreso, solicitudes } = escenario();
    const fila = filasTecnicos([ingreso], solicitudes)[0];
    ingreso.tareas.cuenta.cerradaEl = null;
    expect(accionFrente(fila, "suite", [], "2026-11-12")).toBeNull();
    ingreso.tareas.cuenta.cerradaEl = "2026-11-11";
    expect(accionFrente(fila, "suite", [], "2026-11-12")).toBe("Crear Traza Suite");
    fila.frentes.suite!.estado = "entregada";
    expect(accionFrente(fila, "suite", [], "2026-11-12")).toBeNull();
  });
});

describe("matriz y tiempos", () => {
  it("mantiene un técnico único con frentes independientes y excluye anulados", () => {
    const { ingreso, solicitudes } = escenario();
    solicitudes[0].lineas[0].estado = "entregada";
    const filas = filasTecnicos([ingreso], solicitudes);
    expect(filas).toHaveLength(1);
    expect(Object.values(filas[0].frentes).filter(f => f.estado === "entregada")).toHaveLength(1);
    expect(Object.values(filas[0].frentes).filter(f => f.estado === "pendiente")).toHaveLength(2);
    expect(filasTecnicos([{ ...ingreso, cancelado: true }], solicitudes)).toEqual([]);
    expect(filasTecnicos([ingreso], solicitudes.map(s => ({ ...s, estado: "anulada" } as Solicitud)))).toEqual([]);
  });
  it("tiempos reales excluyen pendientes, cierres futuros y feriados", () => {
    const { store, ingreso, solicitudes } = escenario();
    solicitudes[0].lineas[0].estado = "entregada";
    solicitudes[0].lineas[0].entregadaEl = "2026-11-12";
    solicitudes[1].lineas[0].estado = "entregada";
    solicitudes[1].lineas[0].entregadaEl = "2026-11-20";
    const ctx = { ...store.contexto, hoy: "2026-11-12", feriados: ["2026-11-10"] };
    expect(tiemposReales(filasTecnicos([ingreso], solicitudes), ctx)).toEqual({ cantidad: 1, promedio: 2 });
    expect(tiemposReales([], ctx)).toEqual({ cantidad: 0, promedio: null });
  });
});
