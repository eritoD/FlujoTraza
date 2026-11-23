import { describe, expect, it } from "vitest";
import { arcoAnillo, areaBajo, caminoSuave, tramos } from "../spline";

/** Extrae todas las coordenadas y de un camino "M… C… L…". */
const ys = (d: string) => [...d.matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)].map((m) => Number(m[2]));

describe("spline", () => {
  it("caminoSuave con 0, 1 y 2 puntos", () => {
    expect(caminoSuave([])).toBe("");
    expect(caminoSuave([{ x: 1, y: 2 }])).toBe("M1,2");
    expect(caminoSuave([{ x: 0, y: 0 }, { x: 10, y: 5 }])).toBe("M0,0 L10,5");
  });

  it("una serie monótona no sale del rango de y", () => {
    const p = [0, 1, 4, 9, 10, 10.5].map((y, i) => ({ x: i * 20, y }));
    const d = caminoSuave(p);
    expect(d.startsWith("M0,0 C")).toBe(true);
    for (const y of ys(d)) {
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(10.5);
    }
  });

  it("areaBajo cierra hacia la base", () => {
    expect(areaBajo([{ x: 0, y: 0 }], 50)).toBe("");
    expect(areaBajo([{ x: 0, y: 0 }, { x: 10, y: 5 }], 50)).toBe("M0,0 L10,5 L10,50 L0,50 Z");
  });

  it("tramos corta en los nulos", () => {
    const t = tramos([1, null, 2, 3, null], (v, i) => (v == null ? null : { x: i, y: v }));
    expect(t).toEqual([[{ x: 0, y: 1 }], [{ x: 2, y: 2 }, { x: 3, y: 3 }]]);
  });

  it("arcoAnillo de círculo completo devuelve dos subtrayectos", () => {
    const d = arcoAnillo(100, 100, 92, 62, 0, Math.PI * 2);
    expect(d.match(/M/g)?.length).toBe(2);
    expect(d.match(/Z/g)?.length).toBe(2);
  });
});
