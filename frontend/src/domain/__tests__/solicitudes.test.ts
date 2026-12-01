import { describe, expect, it } from "vitest";
import { accionesDisponibles, calcularPlazo, concordar, resolverDotacion, skuDe } from "../solicitudes";
import { DOTACIONES } from "../../services/mock/maestros";
import { crearStore } from "../../services/mock/store";

const HOY = "2026-11-12";

describe("plazo de solicitud", () => {
  const base = { tipo: "epp" as const, estado: "tomada" as const, cerradaEl: null, enEspera: false, hoy: HOY };
  it("textos y semáforos en orden", () => {
    expect(calcularPlazo({ ...base, diaD: "2026-11-16" })).toMatchObject({ fecha: "2026-11-13", offset: -1, diasRestantes: 1, semaforo: "warn", texto: "Vence mañana" });
    expect(calcularPlazo({ ...base, diaD: "2026-11-13" })).toMatchObject({ diasRestantes: 0, texto: "Vence hoy" });
    expect(calcularPlazo({ ...base, diaD: "2026-11-09" })).toMatchObject({ diasRestantes: -4, atraso: 4, semaforo: "crit", texto: "Atrasada 4 días" });
    expect(calcularPlazo({ ...base, diaD: "2026-11-23" })).toMatchObject({ semaforo: "ok", texto: "Quedan 6 días hábiles" });
    expect(calcularPlazo({ ...base, diaD: "2026-11-23", enEspera: true, areaEspera: "TI" })).toMatchObject({ semaforo: null, texto: "En espera de TI" });
    expect(calcularPlazo({ ...base, diaD: "2026-11-09", estado: "entregada", cerradaEl: "2026-11-11" })).toMatchObject({ semaforo: null, texto: "Entregada 11 nov", atraso: 0 });
  });
  it("concordancia de títulos", () => {
    expect(concordar("epp", "atrasad")).toBe("atrasado");
    expect(concordar("herramientas", "atrasad")).toBe("atrasadas");
    expect(concordar("suite", "atrasad")).toBe("atrasada");
  });
});

describe("dotación", () => {
  it("suma plantillas por cargo y proyecto", () => {
    const fus = resolverDotacion(DOTACIONES, "herramientas", "Técnico fusionador", "ftth-norte").map((x) => x.itemId);
    expect(fus).toEqual(["set-herramientas", "medidor-optico", "fusionadora", "cortadora", "localizador-visual"]);
    const epp = resolverDotacion(DOTACIONES, "epp", "Técnico fusionador", "hfc-centro");
    expect(epp.some((x) => x.itemId === "arnes")).toBe(false);
    expect(skuDe("zapatos-seguridad", "42")).toBe("zapatos-seguridad:42");
    expect(skuDe("casco", null)).toBe("casco");
  });
});

describe("acciones disponibles", () => {
  const sols = crearStore().solicitudes();
  it("según estado", () => {
    const de = (e: string) => sols.find((s) => s.estado === e)!;
    expect(accionesDisponibles(de("nueva"))).toEqual(["tomar"]);
    expect(accionesDisponibles(de("tomada"))).not.toContain("iniciar_preparacion");
    expect(accionesDisponibles(de("lista"))).not.toContain("volver_a_preparacion");
    expect(accionesDisponibles(de("entregada"))).toEqual([]);
  });
});
