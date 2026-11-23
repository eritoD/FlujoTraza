/**
 * Lógica pura de la vista de RRHH sobre los datos del mock (corte 12 nov 2026).
 */
import { describe, expect, it } from "vitest";
import { META_ANTICIPACION_PREAVISO } from "@/domain/constantes";
import { anticipacionPreaviso, camposFaltantes, etapaRrhh, plazosDesdeDiaD, validarNuevoIngreso } from "@/domain/rrhh";
import type { Ingreso } from "@/domain/types";
import { crearStore } from "@/services/mock/store";
import {
  agruparPorEtapa,
  alertasRrhh,
  aNuevoIngreso,
  anticipacionPrevista,
  cambiosFicha,
  coincideBusqueda,
  diaDSugerido,
  faltantesFormulario,
  filtrarOrdenes,
  formularioDeTecnico,
  formularioOrdenVacio,
  leerFiltrosRrhh,
  marcasEje,
  normalizarTexto,
  plazosPorArea,
  proximoHabil,
  textoCampos,
  topeEjeDias,
} from "../logica";

const store = crearStore();
const ctx = store.contexto;
const todos: Ingreso[] = store.ingresos();
const porId = (id: string) => todos.find((i) => i.id === id)!;

describe("filtros del pipeline", () => {
  it("lee los parámetros de la URL e ignora una etapa desconocida", () => {
    expect(leerFiltrosRrhh(new URLSearchParams("proyecto=p1&grupo=g&q=ana&etapa=preaviso"))).toEqual({
      proyectoId: "p1", grupoId: "g", q: "ana", etapa: "preaviso",
    });
    expect(leerFiltrosRrhh(new URLSearchParams("etapa=otra")).etapa).toBe("");
  });

  it("busca sin tildes ni mayúsculas y por RUT", () => {
    expect(normalizarTexto("  Ibáñez ")).toBe("ibanez");
    const i = porId("ing-31");
    expect(coincideBusqueda(i, "IBANEZ")).toBe(true);
    const digitos = i.tecnico.rut.replace(/\D/g, "").slice(0, 5);
    expect(coincideBusqueda(i, digitos)).toBe(true);
    expect(coincideBusqueda(i, "zz")).toBe(false);
    expect(coincideBusqueda(i, "")).toBe(true);
  });

  it("filtra por proyecto y grupo", () => {
    const i = porId("ing-31");
    const r = filtrarOrdenes(todos, { proyectoId: i.proyectoId, grupoId: i.grupoId, q: "" });
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((x) => x.proyectoId === i.proyectoId && x.grupoId === i.grupoId)).toBe(true);
  });
});

describe("etapas y alertas", () => {
  it("agrupa todas las órdenes en sus etapas (4 · 5 · 0 · 27 · 1 en el mock)", () => {
    const g = agruparPorEtapa(todos);
    expect(g.preaviso).toHaveLength(4);
    expect(g.contrato).toHaveLength(5);
    expect(g.listo_dia_d).toHaveLength(0);
    expect(g.ingresado).toHaveLength(27);
    expect(g.cancelado).toHaveLength(1);
    expect(Object.values(g).flat()).toHaveLength(todos.length);
    // activas por Día D ascendente; ingresadas, la más reciente primero
    expect(g.contrato.map((i) => i.diaD)).toEqual([...g.contrato.map((i) => i.diaD)].sort());
    expect(g.ingresado[0].diaD >= g.ingresado[g.ingresado.length - 1].diaD).toBe(true);
  });

  it("alerta fichas incompletas, poca anticipación solo antes del Día D y nada de cancelados", () => {
    const a = alertasRrhh(todos, ctx.feriados);
    const esperadas = todos.filter((i) => !i.cancelado && camposFaltantes(i.tecnico).length).map((i) => i.id).sort();
    expect(a.faltantes).toHaveLength(4); // las 4 fichas incompletas del mock
    expect(a.faltantes.map((x) => x.ingreso.id).sort()).toEqual(esperadas);
    for (const x of a.anticipacion) {
      expect(x.dias).toBeLessThan(META_ANTICIPACION_PREAVISO);
      expect(["preocupacional", "preaviso", "contrato", "listo_dia_d"]).toContain(etapaRrhh(x.ingreso));
      expect(x.dias).toBe(anticipacionPreaviso(x.ingreso, ctx.feriados));
    }
    expect([...a.faltantes, ...a.anticipacion, ...a.contrato].some((x) => x.ingreso.cancelado)).toBe(false);
    expect(a.total).toBe(a.faltantes.length + a.anticipacion.length + a.contrato.length);
  });

  it("textoCampos arma una frase en minúscula y conserva RUT", () => {
    expect(textoCampos(["telefono"])).toBe("teléfono");
    expect(textoCampos(["rut", "email", "ropa"])).toBe("RUT, correo y talla de ropa");
  });
});

describe("nueva orden", () => {
  const base = { ...formularioOrdenVacio(ctx.hoy), nombre: " Ana Pérez ", rut: "20123456-5", cargo: "Técnico instalador" as const, proyectoId: ctx.proyectos[0].id, diaD: "2026-11-20" };

  it("convierte el formulario en NuevoIngresoInput (normaliza RUT, omite vacíos)", () => {
    const input = aNuevoIngreso(base);
    expect(input.tecnico.nombre).toBe("Ana Pérez");
    expect(input.tecnico.rut).toBe("20.123.456-5");
    expect(input.tecnico.tallas).toEqual({ calzado: null, ropa: null });
    expect(input.tecnico.preocupacional).toEqual({ fecha: ctx.hoy, resultado: "aprobado" });
    expect("telefono" in input.tecnico).toBe(false);
    expect("contactoEmergencia" in input.tecnico).toBe(false);
    expect(input.preAviso).toBe(ctx.hoy);
    const conDatos = aNuevoIngreso({ ...base, calzado: "42", ropa: "L", contactoNombre: "Luis", contactoTelefono: "" });
    expect(conDatos.tecnico.tallas).toEqual({ calzado: 42, ropa: "L" });
    expect(conDatos.tecnico.contactoEmergencia).toEqual({ nombre: "Luis", telefono: "" });
  });

  it("el formulario válido no tiene errores y uno vacío marca los obligatorios", () => {
    const op = { hoy: ctx.hoy, proyectos: ctx.proyectos, feriados: ctx.feriados };
    expect(validarNuevoIngreso(aNuevoIngreso(base), op)).toEqual({});
    const e = validarNuevoIngreso(aNuevoIngreso(formularioOrdenVacio(ctx.hoy)), op);
    expect(Object.keys(e).sort()).toEqual(["cargo", "diaD", "nombre", "proyectoId", "rut"]);
  });

  it("los datos pendientes no incluyen el RUT (es obligatorio)", () => {
    expect(faltantesFormulario({ ...base, rut: "" })).toEqual(["telefono", "email", "contactoEmergencia", "calzado", "ropa"]);
    expect(faltantesFormulario({ ...base, telefono: "+56 9 1111 2222", email: "a@b.cl", contactoNombre: "X", contactoTelefono: "+56 9 2222 3333", calzado: "40", ropa: "M" })).toEqual([]);
  });

  it("sugiere el Día D que cumple la meta y calcula la anticipación", () => {
    expect(diaDSugerido("2026-11-12")).toBe("2026-11-17"); // jue + 3 hábiles = mar
    expect(anticipacionPrevista("2026-11-12", "2026-11-17")).toBe(3);
    expect(anticipacionPrevista("2026-11-12", "")).toBeNull();
    expect(anticipacionPrevista("2026-11-12", "2026-11-10")).toBeNull();
    expect(proximoHabil("2026-11-14")).toBe("2026-11-16");
  });

  it("agrupa los 15 plazos por área en el orden de las áreas", () => {
    const g = plazosPorArea(plazosDesdeDiaD("2026-11-20"));
    expect(g.map((a) => a.areaId)).toEqual(["rrhh", "proyectos", "capacitacion", "logistica", "ti", "flota", "acreditacion"]);
    expect(g.flatMap((a) => a.plazos)).toHaveLength(15);
    expect(g[0].plazos[0]).toMatchObject({ tareaDefId: "contrato", plazo: "2026-11-17" });
  });
});

describe("ficha: cambios", () => {
  const t = porId("ing-35").tecnico;

  it("sin tocar nada no hay cambios", () => {
    expect(cambiosFicha(t, formularioDeTecnico(t))).toEqual({});
  });

  it("envía solo lo cambiado; tallas y preocupacional completos", () => {
    const f = { ...formularioDeTecnico(t), telefono: "  +56 9 9999 0000 ", calzado: "40" };
    expect(cambiosFicha(t, f)).toEqual({ telefono: "+56 9 9999 0000", tallas: { calzado: 40, ropa: t.tallas.ropa } });
    const p = { ...formularioDeTecnico(t), preocupacionalResultado: "pendiente" as const };
    expect(cambiosFicha(t, p)).toEqual({ preocupacional: { fecha: t.preocupacional.fecha, resultado: "pendiente" } });
  });

  it("un RUT reescrito con otro formato no cuenta como cambio", () => {
    const sinPuntos = t.rut.replace(/\./g, "");
    expect(cambiosFicha(t, { ...formularioDeTecnico(t), rut: sinPuntos })).toEqual({});
  });

  it("vaciar el contacto lo envía vacío (el servidor lo quita)", () => {
    const conContacto = todos.find((i) => i.tecnico.contactoEmergencia)!.tecnico;
    const f = { ...formularioDeTecnico(conContacto), contactoNombre: "", contactoTelefono: "" };
    expect(cambiosFicha(conContacto, f)).toEqual({ contactoEmergencia: { nombre: "", telefono: "" } });
  });
});

describe("cumplimiento: eje", () => {
  it("el tope deja aire sobre el máximo y nunca baja de meta + 2", () => {
    expect(topeEjeDias([1, 2])).toBe(6);
    expect(topeEjeDias([7])).toBe(8);
    expect(topeEjeDias([])).toBe(6);
    expect(marcasEje(8)).toEqual([0, 2, 4, 6, 8]);
    expect(marcasEje(6)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});
