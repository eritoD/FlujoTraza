import { describe, expect, it } from "vitest";
import { cursoConSobrecosto, documentosPendientes, DOCUMENTOS_MINIMOS, tiempoPerdido } from "../acreditacion";

describe("regla de 48 h para cursos", () => {
  it("con menos de 48 h de anticipación hay sobrecosto", () => {
    expect(cursoConSobrecosto("2026-11-25", "2026-11-26")).toBe(true);
    expect(cursoConSobrecosto("2026-11-25", "2026-11-27")).toBe(false);
    expect(cursoConSobrecosto("2026-11-25", "2026-12-02")).toBe(false);
  });
});

describe("documentos mínimos", () => {
  it("lista los pendientes", () => {
    expect(documentosPendientes()).toHaveLength(DOCUMENTOS_MINIMOS.length);
    expect(documentosPendientes(["cedula"])).not.toContain("cedula");
    expect(documentosPendientes(DOCUMENTOS_MINIMOS.map((d) => d.id))).toEqual([]);
  });
});

describe("tiempo perdido por acreditación", () => {
  it("cuenta días hábiles entre listo y acreditado, o hasta hoy si sigue pendiente", () => {
    expect(tiempoPerdido("2026-11-23", "2026-11-25", "2026-11-30")).toBe(2);
    expect(tiempoPerdido("2026-11-23", null, "2026-11-25")).toBe(2);
    expect(tiempoPerdido(null, null, "2026-11-25")).toBe(0);
  });
});
