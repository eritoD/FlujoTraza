import { describe, expect, it } from "vitest";
import { derivarAvisos, resumenLogistica } from "../avisos";
import { crearStore } from "../../services/mock/store";

describe("avisos", () => {
  const st = crearStore();
  const ingresos = st.ingresosPorId();
  const sols = st.solicitudes(ingresos);
  const avisos = derivarAvisos(sols, ingresos, st.contexto);

  it("crit primero y como máximo un aviso de plazo por solicitud", () => {
    const primerWarn = avisos.findIndex((a) => a.nivel === "warn");
    if (primerWarn >= 0) expect(avisos.slice(primerWarn).every((a) => a.nivel === "warn")).toBe(true);
    const plazo = avisos.filter((a) => ["solicitud_atrasada", "solicitud_sin_tomar", "solicitud_por_vencer"].includes(a.tipo));
    expect(new Set(plazo.map((a) => a.solicitudId)).size).toBe(plazo.length);
  });
  it("ids estables y textos", () => {
    for (const a of avisos) expect(a.id).toBe(`${a.tipo}:${a.solicitudId}`);
    expect(avisos.some((a) => /^EPP atrasado \d+ días?$/.test(a.titulo))).toBe(true);
    expect(avisos.some((a) => / y sin tomar$/.test(a.titulo))).toBe(true);
    expect(avisos.some((a) => a.titulo.startsWith("Falta stock: zapatos de seguridad"))).toBe(true);
  });
  it("las solicitudes en espera no generan aviso de plazo", () => {
    const espera = new Set(sols.filter((s) => s.enEspera).map((s) => s.id));
    expect(avisos.some((a) => espera.has(a.solicitudId) && a.tipo.startsWith("solicitud_"))).toBe(false);
  });
  it("filtra por proyecto y tipo", () => {
    const f = derivarAvisos(sols, ingresos, st.contexto, { proyectoId: "hogar-sur", tipos: ["falta_stock"] });
    expect(f.every((a) => a.proyectoId === "hogar-sur" && a.tipo === "falta_stock")).toBe(true);
  });
  it("resumen de logística", () => {
    const r = resumenLogistica(sols, 7);
    expect(r.abiertas).toBe(22);
    expect(r.porEstado.entregada + r.porEstado.anulada + r.abiertas).toBe(54);
    expect(r.unidadesAComprar).toBe(7);
    expect(r.sinTomar).toBe(r.porEstado.nueva);
    expect(r.conFaltaStock).toBeGreaterThanOrEqual(2);
  });
});
