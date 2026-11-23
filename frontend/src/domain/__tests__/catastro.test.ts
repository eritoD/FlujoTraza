import { describe, expect, it } from "vitest";
import { compararTalla, construirCatastro, nivelFilaCatastro } from "../catastro";
import { crearStore } from "../../services/mock/store";

describe("catastro", () => {
  const st = crearStore();
  const sols = st.solicitudes();
  const cat = construirCatastro(sols, [...st.stock.values()], st.contexto.catalogo, {}, st.hoy);

  it("cumple las fórmulas de §5.4 en cada fila", () => {
    for (const f of cat.filas) {
      expect(f.disponible).toBe(f.enBodega - f.comprometido);
      expect(f.faltante).toBe(Math.max(0, f.necesario - f.enBodega));
      expect(f.aComprar).toBe(Math.max(0, f.faltante - f.enCompra));
      expect(f.nivel).toBe(nivelFilaCatastro(f));
      expect(f.demanda.reduce((s, d) => s + d.cantidad, 0)).toBe(f.necesario);
    }
  });
  it("no incluye ítems sin control de stock", () => {
    expect(cat.filas.some((f) => f.itemId === "cuenta-suite")).toBe(false);
  });
  it("filtra por categoría y por faltante", () => {
    const epp = construirCatastro(sols, [...st.stock.values()], st.contexto.catalogo, { categoria: "epp" }, st.hoy);
    expect(epp.filas.every((f) => f.categoria === "epp")).toBe(true);
    const falt = construirCatastro(sols, [...st.stock.values()], st.contexto.catalogo, { soloConFaltante: true }, st.hoy);
    expect(falt.filas.every((f) => f.faltante > 0 || f.faltanteDeclarado)).toBe(true);
    expect(falt.totales.unidadesAComprar).toBe(cat.totales.unidadesAComprar);
  });
  it("niveles", () => {
    expect(nivelFilaCatastro({ aComprar: 1, faltante: 2, faltanteDeclarado: false })).toBe("crit");
    expect(nivelFilaCatastro({ aComprar: 0, faltante: 2, faltanteDeclarado: false })).toBe("warn");
    expect(nivelFilaCatastro({ aComprar: 0, faltante: 0, faltanteDeclarado: true })).toBe("warn");
    expect(nivelFilaCatastro({ aComprar: 0, faltante: 0, faltanteDeclarado: false })).toBe("ok");
  });
  it("ordena tallas", () => {
    expect(["XL", "S", "M"].sort(compararTalla)).toEqual(["S", "M", "XL"]);
    expect(["42", "38", "45"].sort(compararTalla)).toEqual(["38", "42", "45"]);
  });
});
