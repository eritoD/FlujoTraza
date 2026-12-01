import { describe, expect, it } from "vitest";
import { CABECERA_ENTREGAS, leerEntregas } from "../importarEntregas";

describe("CSV externo de entregas", () => {
  it("admite punto y coma, comillas, BOM y conserva los números de fila", () => {
    const cabecera = CABECERA_ENTREGAS.replaceAll(",", ";");
    const filas = leerEntregas(`\uFEFF${cabecera}\r\n\r\n"";"12345678-5";epp;parcial;2026-11-11\r\n`);
    expect(filas).toEqual([{ fila: 3, entrega: { ingresoId: "", rut: "12345678-5", tipo: "epp", estado: "parcial", fecha: "2026-11-11" } }]);
  });
  it("señala filas con comillas mal cerradas, sin cortar la lectura de las siguientes", () => {
    const filas = leerEntregas(`${CABECERA_ENTREGAS}\n"ing-01,,epp,completa,2026-11-12\nj,,herramientas,completa,2026-11-12`);
    expect(filas[0]).toMatchObject({ fila: 2, error: expect.any(String) });
    expect(filas[1]).toMatchObject({ fila: 3, entrega: { tipo: "herramientas" } });
  });
  it("rechaza exportaciones sin cabecera válida o sin entregas", () => {
    expect(() => leerEntregas("folio,despachado\nA,si")).toThrow(/primera fila/);
    expect(() => leerEntregas(CABECERA_ENTREGAS)).toThrow(/2.000 filas/);
  });
});
