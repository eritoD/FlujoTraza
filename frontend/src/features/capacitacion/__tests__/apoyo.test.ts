import { describe, expect, it } from "vitest";
import { metricasCapacitacion } from "@/domain/capacitacion";
import { crearStore } from "@/services/mock/store";
import type { Ingreso, SesionCurso } from "@/domain/types";
import { ApiError } from "@/services/api";
import {
  candidatosAprobacion,
  destinosReprogramacion,
  distribucionInduccion,
  esFechaISO,
  fechaMinimaReprogramacion,
  filasSesion,
  filtrarSesiones,
  leerNota,
  leerSemana,
  mensajeCapacitacion,
  pendientesDeRegistro,
  sesionesPorDia,
  textoDiasPara,
  validarRegistro,
  validarReprogramacion,
} from "../apoyo";

const store = crearStore();
const hoy = store.hoy;
const ingresos = store.ingresos();
const sesiones = store.sesiones();
const porId = new Map<string, Ingreso>(ingresos.map((i) => [i.id, i]));

describe("semana de la URL", () => {
  it("valida fechas ISO", () => {
    expect(esFechaISO("2026-11-12")).toBe(true);
    expect(esFechaISO("2026-02-30")).toBe(false);
    expect(esFechaISO("12-11-2026")).toBe(false);
    expect(esFechaISO(null)).toBe(false);
  });
  it("sin parámetro o inválido usa la semana del corte; cualquier día lleva a su lunes", () => {
    expect(leerSemana(null, "2026-11-12").inicio).toBe("2026-11-09");
    expect(leerSemana("basura", "2026-11-12").inicio).toBe("2026-11-09");
    expect(leerSemana("2026-11-19", "2026-11-12").inicio).toBe("2026-11-16");
  });
  it("reparte las sesiones por día de la semana", () => {
    const semana = leerSemana(null, hoy);
    const m = sesionesPorDia(sesiones, semana);
    expect([...m.keys()]).toEqual(semana.dias);
    const total = [...m.values()].reduce((n, l) => n + l.length, 0);
    expect(total).toBe(sesiones.filter((s) => s.fecha >= semana.inicio && s.fecha <= semana.fin).length);
  });
  it("filtra por curso y grupo", () => {
    const f = filtrarSesiones(sesiones, { cursoId: "facil", grupoId: "g11-9" });
    expect(f.length).toBeGreaterThan(0);
    expect(f.every((s) => s.cursoId === "facil" && s.grupoId === "g11-9")).toBe(true);
  });
});

describe("asistencia pendiente y filas de sesión", () => {
  it("hoy queda un técnico sin registrar en Fácil del grupo 9 nov", () => {
    const p = pendientesDeRegistro(sesiones, hoy);
    expect(p.some((x) => x.sesion.id === "ses-g11-9-facil" && x.sinRegistrar === 1)).toBe(true);
    expect(p.every((x) => x.sesion.fecha <= hoy)).toBe(true);
  });

  it("CAEM práctico de mañana: no se registra, los sin EPP quedan fuera de la aprobación masiva", () => {
    const s = sesiones.find((x) => x.id === "ses-g11-9-caemPr")!;
    const filas = filasSesion(s, porId, sesiones, hoy);
    expect(filas.every((f) => !f.puedeRegistrar)).toBe(true);
    expect(candidatosAprobacion(filas).aprobables).toEqual([]);
    const bloqueadas = filas.filter((f) => f.bloqueadaPor.includes("epp"));
    expect(bloqueadas.length).toBe(2);
    // Los bloqueados van primero.
    expect(filas.slice(0, 2).every((f) => f.bloqueadaPor.length)).toBe(true);
  });

  it("aprobación masiva excluye bloqueados con su razón", () => {
    const s = sesiones.find((x) => x.id === "ses-g11-9-caemPr")!;
    const realizada: SesionCurso = { ...s, fecha: hoy };
    const filas = filasSesion(realizada, porId, sesiones, hoy);
    const c = candidatosAprobacion(filas);
    expect(c.excluidos.length).toBe(2);
    expect(c.excluidos[0].razon).toContain("EPP");
    expect(c.aprobables.length).toBe(filas.length - 2);
  });

  it("una inscripción reprogramada no se registra ni se vuelve a reprogramar", () => {
    const s = sesiones.find((x) => x.inscritos.some((a) => a.estado === "reprogramado"))!;
    const f = filasSesion(s, porId, sesiones, hoy).find((x) => x.asistencia.estado === "reprogramado")!;
    expect(f.puedeRegistrar).toBe(false);
    expect(f.puedeReprogramar).toBe(false);
  });
});

describe("formularios", () => {
  it("lee notas con coma o punto, entre 1,0 y 7,0", () => {
    expect(leerNota("6,5")).toBe(6.5);
    expect(leerNota("7")).toBe(7);
    expect(leerNota("")).toBeNull();
    expect(leerNota("7,5")).toBe("invalida");
    expect(leerNota("0,9")).toBe("invalida");
    expect(leerNota("6,55")).toBe("invalida");
  });
  it("motivo obligatorio en ausente y reprobado", () => {
    expect(validarRegistro({ estado: "aprobado", nota: "", motivo: "" })).toEqual({});
    expect(validarRegistro({ estado: "ausente", nota: "", motivo: " " }).motivo).toBeTruthy();
    expect(validarRegistro({ estado: "reprobado", nota: "9", motivo: "x" }).nota).toBeTruthy();
  });
  it("fecha mínima de reprogramación: hábil, ≥ hoy y ≥ Día D", () => {
    expect(fechaMinimaReprogramacion("2026-11-09", "2026-11-12")).toBe("2026-11-12");
    expect(fechaMinimaReprogramacion("2026-11-16", "2026-11-12")).toBe("2026-11-16");
    expect(fechaMinimaReprogramacion("2026-11-09", "2026-11-14")).toBe("2026-11-16");
  });
  it("valida destino, día hábil, fecha mínima y motivo", () => {
    const base = { modo: "fecha" as const, sesionDestinoId: "", nuevaFecha: "2026-11-14", motivo: "x" };
    const o = { minima: "2026-11-12", destinos: [] };
    expect(validarReprogramacion(base, o).nuevaFecha).toMatch(/lunes a viernes/);
    expect(validarReprogramacion({ ...base, nuevaFecha: "2026-11-11" }, o).nuevaFecha).toMatch(/12 nov/);
    expect(validarReprogramacion({ ...base, nuevaFecha: "2026-11-13", motivo: "" }, o)).toEqual({ motivo: expect.any(String) });
    expect(validarReprogramacion({ ...base, modo: "sesion" }, o).destino).toBeTruthy();
  });
  it("destinos: mismo curso, desde hoy y Día D, sin otra inscripción vigente", () => {
    const i = ingresos.find((x) => x.grupoId === "g11-9")!;
    const d = destinosReprogramacion(sesiones, { cursoId: "caemPr", ingresoId: i.id, diaD: i.diaD, hoy });
    expect(d.every((x) => x.sesion.cursoId === "caemPr" && x.sesion.fecha >= hoy)).toBe(true);
    expect(d.some((x) => x.sesion.id === "ses-g11-9-caemPr")).toBe(false);
  });
});

describe("textos y métricas", () => {
  it("días para el CAEM", () => {
    expect([textoDiasPara(0), textoDiasPara(1), textoDiasPara(3), textoDiasPara(-1), textoDiasPara(-2)]).toEqual([
      "hoy",
      "mañana",
      "en 3 días hábiles",
      "atrasado 1 día hábil",
      "atrasado 2 días hábiles",
    ]);
  });
  it("explica tarea_bloqueada con el área responsable", () => {
    const m = mensajeCapacitacion(new ApiError("tarea_bloqueada", "No se puede aprobar CAEM práctico: falta EPP por talla.", { bloqueadaPor: ["epp"] }));
    expect(m).toContain("Responsable: Logística");
    expect(m).toContain("reprográmalo");
  });
  it("la distribución de inducción coincide con metricasCapacitacion", () => {
    const dist = distribucionInduccion(ingresos);
    const m = metricasCapacitacion(ingresos, sesiones, hoy);
    expect(dist.reduce((s, x) => s + x.n, 0)).toBe(m.induccion.terminados);
    const prom = dist.reduce((s, x) => s + x.dias * x.n, 0) / m.induccion.terminados;
    expect(prom).toBeCloseTo(m.induccion.promedioDias!, 6);
  });
});
