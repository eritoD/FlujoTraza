import { describe, expect, it } from "vitest";
import { diasHabiles, fmt, fmtCorto, fmtDecimal, fmtLargo, fmtRel, pct, sumarHabiles } from "../fechas";

describe("fechas", () => {
  it("sumarHabiles salta fines de semana en ambos sentidos", () => {
    expect(sumarHabiles("2026-11-12", 1)).toBe("2026-11-13"); // jue → vie
    expect(sumarHabiles("2026-11-13", 1)).toBe("2026-11-16"); // vie → lun
    expect(sumarHabiles("2026-11-16", -1)).toBe("2026-11-13");
    expect(sumarHabiles("2026-11-16", -3)).toBe("2026-11-11");
    expect(sumarHabiles("2026-11-16", 0)).toBe("2026-11-16");
    expect(sumarHabiles("2026-11-16", -0)).toBe("2026-11-16");
  });
  it("diasHabiles cuenta con signo como bd() del prototipo", () => {
    expect(diasHabiles("2026-11-12", "2026-11-12")).toBe(0);
    expect(diasHabiles("2026-11-12", "2026-11-16")).toBe(2);
    expect(diasHabiles("2026-11-16", "2026-11-12")).toBe(-2);
    expect(diasHabiles("2026-11-14", "2026-11-15")).toBe(0); // sáb → dom
  });
  it("respeta feriados", () => {
    expect(sumarHabiles("2026-11-12", 1, ["2026-11-13"])).toBe("2026-11-16");
    expect(diasHabiles("2026-11-12", "2026-11-16", ["2026-11-13"])).toBe(1);
  });
  it("formatos", () => {
    expect(fmt("2026-11-12")).toBe("12 nov");
    expect(fmt(null)).toBe("—");
    expect(fmtRel(0)).toBe("D");
    expect(fmtRel(5)).toBe("D+5");
    expect(fmtRel(-3)).toBe("D−3");
    expect(fmtLargo("2026-11-12")).toBe("jueves 12 de noviembre de 2026");
    expect(fmtCorto("2026-11-13")).toBe("vie 13 nov");
    expect(fmtDecimal(7.842)).toBe("7,8");
    expect(pct(294, 385)).toBe(76);
    expect(pct(1, 0)).toBeNull();
  });
});
