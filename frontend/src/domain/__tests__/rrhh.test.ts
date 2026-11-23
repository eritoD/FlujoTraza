import { describe, expect, it } from "vitest";
import { crearStore } from "@/services/mock/store";
import { TAREAS } from "../constantes";
import { sumarHabiles } from "../fechas";
import { reglasDeFlujo, statsArea } from "../metricas";
import { derivarIngreso, type IngresoHechos, type TareaHechos } from "../reglasIngreso";
import {
  calcularDvRut,
  camposFaltantes,
  etapaRrhh,
  metricasRrhh,
  normalizarRut,
  plazosDesdeDiaD,
  validarFicha,
  validarNuevoIngreso,
  validarRut,
} from "../rrhh";
import type { TareaDefId, Tecnico } from "../types";

const HOY = "2026-11-12";

const tecnico = (cambios: Partial<Tecnico> = {}): Tecnico => ({
  id: "t1",
  nombre: "Prueba Uno",
  cargo: "Técnico instalador",
  rut: "12.345.678-5",
  telefono: "+56 9 1234 5678",
  email: "prueba@correo.cl",
  contactoEmergencia: { nombre: "Ana Uno", telefono: "+56 9 8765 4321" },
  licenciaClaseB: true,
  preocupacional: { fecha: "2026-11-02", resultado: "aprobado" },
  tallas: { calzado: 42, ropa: "L" },
  ...cambios,
});

function ingreso(diaD: string, cerradas: Partial<Record<TareaDefId, string>>, extra: Partial<IngresoHechos> = {}) {
  const tareas = {} as Record<TareaDefId, TareaHechos>;
  for (const d of TAREAS) {
    tareas[d.id] = { defId: d.id, areaId: d.areaId, responsableId: "x", plazo: sumarHabiles(diaD, d.offset), cerradaEl: cerradas[d.id] ?? null };
  }
  const h: IngresoHechos = {
    id: "i1", tecnico: tecnico(), proyectoId: "p", grupoId: "g", diaD, preAviso: sumarHabiles(diaD, -5), cancelado: false, tareas, ...extra,
  };
  return derivarIngreso(h, HOY);
}

describe("RUT chileno (módulo 11)", () => {
  it("calcula el dígito verificador, con 0 y K", () => {
    expect(calcularDvRut(12345678)).toBe("5");
    expect(calcularDvRut("11111111")).toBe("1");
    expect(calcularDvRut(7654321)).toBe("6");
    expect(calcularDvRut(10000004)).toBe("0");
    expect(calcularDvRut(10000013)).toBe("K");
  });
  it("normaliza cualquier escritura válida", () => {
    expect(normalizarRut("12345678-5")).toBe("12.345.678-5");
    expect(normalizarRut(" 12.345.678-5 ")).toBe("12.345.678-5");
    expect(normalizarRut("123456785")).toBe("12.345.678-5");
    expect(normalizarRut("10000013-k")).toBe("10.000.013-K");
    expect(normalizarRut("7.654.321-6")).toBe("7.654.321-6");
  });
  it("rechaza dígito verificador incorrecto o formato inválido", () => {
    expect(validarRut("12.345.678-9")).toBe(false);
    expect(validarRut("10000013-0")).toBe(false);
    expect(validarRut("12.345.678-X")).toBe(false);
    expect(validarRut("abc")).toBe(false);
    expect(validarRut("")).toBe(false);
  });
});

describe("ficha del técnico", () => {
  it("camposFaltantes lista los obligatorios vacíos en orden", () => {
    expect(camposFaltantes(tecnico())).toEqual([]);
    const t = tecnico({ telefono: " ", email: "", contactoEmergencia: undefined, tallas: { calzado: null, ropa: "M" } });
    expect(camposFaltantes(t)).toEqual(["telefono", "email", "contactoEmergencia", "calzado"]);
    expect(camposFaltantes(tecnico({ contactoEmergencia: { nombre: "Ana", telefono: "" } }))).toEqual(["contactoEmergencia"]);
  });
  it("validarFicha solo revisa lo presente y acepta vacíos como faltantes", () => {
    expect(validarFicha({ telefono: "", email: "" }, { hoy: HOY })).toEqual({});
    const e = validarFicha({ email: "sin-arroba", telefono: "12", tallas: { calzado: 60, ropa: null } }, { hoy: HOY });
    expect(Object.keys(e).sort()).toEqual(["calzado", "email", "telefono"]);
    expect(validarFicha({ preocupacional: { fecha: HOY, resultado: "rechazado" } }, { hoy: HOY }).preocupacional).toBeTruthy();
    expect(validarFicha({ contactoEmergencia: { nombre: "Ana", telefono: "" } }, { hoy: HOY }).contactoEmergencia).toBeTruthy();
  });
  it("detecta RUT duplicado salvo el del propio ingreso", () => {
    const ruts = new Map([["12.345.678-5", "ing-01"]]);
    expect(validarFicha({ rut: "12345678-5" }, { hoy: HOY, rutsVigentes: ruts }).rut).toMatch(/Ya existe/);
    expect(validarFicha({ rut: "12345678-5" }, { hoy: HOY, rutsVigentes: ruts, ingresoId: "ing-01" })).toEqual({});
  });
});

describe("validarNuevoIngreso", () => {
  const base = {
    tecnico: { nombre: "Nuevo Técnico", rut: "10000013-K", cargo: "Técnico fusionador" as const },
    proyectoId: "ftth-norte",
    diaD: "2026-11-30",
  };
  const op = { hoy: HOY, proyectos: [{ id: "ftth-norte" }] };
  it("acepta lo mínimo", () => expect(validarNuevoIngreso(base, op)).toEqual({}));
  it("Día D en fin de semana, en el pasado o ausente", () => {
    expect(validarNuevoIngreso({ ...base, diaD: "2026-11-28" }, op).diaD).toMatch(/hábil/);
    expect(validarNuevoIngreso({ ...base, diaD: "2026-11-11" }, op).diaD).toMatch(/pasado/);
    expect(validarNuevoIngreso({ ...base, diaD: "" }, op).diaD).toBeTruthy();
  });
  it("Día D = hoy es válido", () => expect(validarNuevoIngreso({ ...base, diaD: HOY }, op)).toEqual({}));
  it("pre-aviso futuro o posterior al Día D", () => {
    expect(validarNuevoIngreso({ ...base, preAviso: "2026-11-13" }, op).preAviso).toMatch(/futura/);
    expect(validarNuevoIngreso({ ...base, diaD: HOY, preAviso: HOY }, op)).toEqual({});
  });
  it("campos obligatorios y proyecto", () => {
    const e = validarNuevoIngreso({ ...base, tecnico: { nombre: "", rut: "1-9", cargo: "Otro" as never }, proyectoId: "x" }, op);
    expect(Object.keys(e).sort()).toEqual(["cargo", "nombre", "proyectoId", "rut"]);
  });
});

describe("etapa de RRHH", () => {
  it("preocupacional pendiente", () => {
    const i = ingreso("2026-11-23", {});
    i.tecnico.preocupacional.resultado = "pendiente";
    expect(etapaRrhh(i)).toBe("preocupacional");
  });
  it("preaviso → contrato → listo para Día D → ingresado", () => {
    expect(etapaRrhh(ingreso("2026-11-23", {}))).toBe("preaviso");
    expect(etapaRrhh(ingreso("2026-11-23", { contrato: "2026-11-10" }))).toBe("contrato");
    const previas = Object.fromEntries(TAREAS.filter((d) => d.offset <= 0).map((d) => [d.id, "2026-11-11"]));
    expect(etapaRrhh(ingreso("2026-11-23", previas))).toBe("listo_dia_d");
    expect(etapaRrhh(ingreso("2026-11-09", { contrato: "2026-11-03" }))).toBe("ingresado");
  });
  it("Día D alcanzado sin contrato sigue en preaviso; cancelado manda", () => {
    expect(etapaRrhh(ingreso("2026-11-09", {}))).toBe("preaviso");
    expect(etapaRrhh(ingreso("2026-11-23", { contrato: "2026-11-10" }, { cancelado: true }))).toBe("cancelado");
  });
});

describe("plazos desde el Día D", () => {
  it("15 plazos ordenados por offset", () => {
    const p = plazosDesdeDiaD("2026-11-23");
    expect(p).toHaveLength(15);
    expect(p[0]).toMatchObject({ tareaDefId: "contrato", offset: -3, plazo: "2026-11-18" });
    expect(p.at(-1)!.offset).toBe(5);
    expect(p.find((x) => x.tareaDefId === "caemPr")!.plazo).toBe("2026-11-27");
  });
});

describe("métricas de RRHH sobre los datos de ejemplo", () => {
  const store = crearStore();
  const ingresos = store.ingresos();
  const m = metricasRrhh(ingresos, store.hoy);
  const vigentes = ingresos.filter((i) => !i.cancelado);

  it("contratos a tiempo = cumplimiento de RRHH (23 / 32)", () => {
    const s = statsArea(vigentes, "rrhh", store.hoy);
    expect([m.contratos.aTiempo, m.contratos.exigibles]).toEqual([s.onTime, s.vencibles]);
    expect([m.contratos.aTiempo, m.contratos.exigibles, m.contratos.pct]).toEqual([23, 32, 72]);
  });
  it("anticipación del pre-aviso = regla 'Aviso con anticipación'", () => {
    const regla = reglasDeFlujo(vigentes, store.hoy).find((r) => r.id === "aviso")!;
    expect([m.anticipacion.cumplen, m.anticipacion.total]).toEqual([regla.cumple, regla.total]);
    expect(m.anticipacion.meta).toBe(3);
  });
  it("cuatro órdenes con datos faltantes, todas de técnicos que aún no ingresan", () => {
    expect(m.datosFaltantes.ordenes).toBe(4);
    for (const id of m.datosFaltantes.ingresoIds) expect(ingresos.find((i) => i.id === id)!.diaD > store.hoy).toBe(true);
  });
  it("porEtapa cuenta todas las órdenes y porGrupo las vigentes", () => {
    expect(Object.values(m.porEtapa).reduce((a, b) => a + b, 0)).toBe(37);
    expect(m.porEtapa.cancelado).toBe(1);
    expect(m.porEtapa.preaviso).toBe(4);
    expect(m.porGrupo.reduce((a, g) => a + g.ordenes, 0)).toBe(36);
    expect(m.porGrupo.map((g) => g.diaD)).toEqual([...m.porGrupo.map((g) => g.diaD)].sort());
  });
  it("todas las fichas de ejemplo tienen RUT válido y único", () => {
    const ruts = ingresos.map((i) => i.tecnico.rut);
    for (const r of ruts) expect(validarRut(r), r).toBe(true);
    expect(new Set(ruts).size).toBe(ruts.length);
  });
});
