import { describe, expect, it } from "vitest";
import type { CasoAcreditacion, VentanaFolio } from "@/domain/acreditacion";
import { agendaDeAccion, construirHitos, mesVecino, semanasDelMes, textoPlazo } from "../calendario";

const hoy = "2026-11-12";
const ventana: VentanaFolio = { id: "f1", mandante: "Entel", apertura: "2026-11-09", cierre: "2026-11-18" };
const caso = (resto: Partial<CasoAcreditacion> = {}): CasoAcreditacion => ({
  id: "ac-1", nombre: "Ana Soto", rut: "1-9", cargo: "Técnico instalador", proyectoId: "p", mandante: "Entel",
  estado: "seleccionado", estadoFolio: "pendiente", compromisos: [], historial: [],
  validacionMandante: { resultado: "pendiente" }, documentosEntregados: [], preocupacional: { fecha: hoy, resultado: "pendiente" },
  fechasMandante: {}, ...resto,
});

describe("calendario de trabajo", () => {
  it("calcula con antelación lo que falta antes de la fecha de ingreso tentativa", () => {
    const hitos = construirHitos([caso({ fechaTentativa: "2026-11-26" })], [], [], hoy, []);
    const por = (tipo: string) => hitos.find((h) => h.tipo === tipo);
    expect(por("ingreso")).toMatchObject({ fecha: "2026-11-26", tentativa: true });
    expect(por("mandante")?.fecha).toBe("2026-11-19");
    expect(por("pedir_cursos")?.fecha).toBe("2026-11-24");
    expect(por("documentos")?.fecha).toBe("2026-11-23");
  });

  it("no pide validación ni preocupacional que ya están aprobados", () => {
    const hitos = construirHitos([caso({
      fechaTentativa: "2026-11-26", validacionMandante: { resultado: "aprobada" }, preocupacional: { fecha: hoy, resultado: "aprobado" },
    })], [], [], hoy, []);
    expect(hitos.map((h) => h.tipo)).not.toContain("mandante");
    expect(hitos.map((h) => h.tipo)).not.toContain("preocupacional");
  });

  it("marca el cierre del folio como urgente y cuenta los casos sin cargar", () => {
    const hitos = construirHitos([caso({ ventanaId: "f1" })], [ventana], [], "2026-11-17", []);
    expect(hitos.find((h) => h.tipo === "carga")).toMatchObject({ fecha: "2026-11-18", nivel: "crit" });
    expect(hitos.find((h) => h.tipo === "cierre_folio")?.detalle).toBe("1 caso sin cargar");
  });

  it("ignora casos cerrados o ya acreditados", () => {
    const hitos = construirHitos([caso({ fechaTentativa: "2026-11-26", cancelado: true }), caso({ id: "b", estadoFolio: "acreditado", fechaTentativa: "2026-11-26" })], [], [], hoy, []);
    expect(hitos).toEqual([]);
  });

  it("ordena la agenda en vencido, hoy, 7 días y 30 días, sin contar informativos", () => {
    const hitos = construirHitos([caso({ fechaTentativa: "2026-11-20", compromisos: [{ areaId: "rrhh", fecha: "2026-11-13" }] })], [], [], hoy, []);
    const grupos = agendaDeAccion(hitos, hoy);
    expect(grupos.map((g) => g.id)).toEqual(["vencido", "semana", "mes"].filter((id) => grupos.some((g) => g.id === id)));
    expect(grupos.flatMap((g) => g.hitos).some((h) => h.tipo === "ingreso" || h.tipo === "compromiso")).toBe(false);
  });

  it("arma semanas de lunes a domingo y navega entre meses", () => {
    const semanas = semanasDelMes("2026-11");
    expect(semanas[0][0].fecha).toBe("2026-10-26");
    expect(semanas.at(-1)![6].fecha).toBe("2026-12-06");
    expect(semanas.flat().filter((d) => d.delMes)).toHaveLength(30);
    expect(mesVecino("2026-12", 1)).toBe("2027-01");
    expect(mesVecino("2026-01", -1)).toBe("2025-12");
    expect(textoPlazo(-2)).toBe("Vencido hace 2 d háb.");
    expect(textoPlazo(0)).toBe("Hoy");
  });
});
