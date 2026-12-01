import { describe, expect, it } from "vitest";
import type { CasoAcreditacion, VentanaFolio } from "@/domain/acreditacion";
import { CURSO_IDS } from "@/domain/constantes";
import type { Ingreso } from "@/domain/types";
import {
  accionesDeCaso, bloqueosDeCarga, compromisosFueraDeVentana, estadoVentana, ventanasDelCaso, ventanasDelMes,
} from "../modelo";

const caso: CasoAcreditacion = {
  id: "ac-1", nombre: "Ana Soto", rut: "12.345.678-5", cargo: "Técnico instalador", proyectoId: "pr-1",
  mandante: "Portal Norte", estado: "seleccionado", estadoFolio: "pendiente", compromisos: [], historial: [],
};

const ventana: VentanaFolio = { id: "f-1", mandante: "Portal Norte", apertura: "2026-11-28", cierre: "2026-12-03" };

describe("ventanas de folio", () => {
  it("incluye ambos extremos y distingue apertura futura de ventana abierta", () => {
    expect(estadoVentana(ventana, "2026-11-27")).toBe("futura");
    expect(estadoVentana(ventana, ventana.apertura)).toBe("abierta");
    expect(estadoVentana(ventana, ventana.cierre)).toBe("abierta");
    expect(estadoVentana(ventana, "2026-12-04")).toBe("cerrada");
  });

  it("muestra ventanas que cruzan de mes y filtra el mandante sin distinguir mayúsculas", () => {
    const otra = { ...ventana, id: "f-2", apertura: "2026-12-05", cierre: "2026-12-30", mandante: "portal NORTE" };
    const externa = { ...ventana, id: "f-3", mandante: "Otra plataforma" };
    expect(ventanasDelMes([otra, ventana], "2026-11")).toEqual([ventana]);
    expect(ventanasDelMes([otra, ventana], "2026-12")).toEqual([ventana, otra]);
    expect(ventanasDelCaso(caso, [otra, externa, ventana])).toEqual([ventana, otra]);
  });

  it("alerta compromisos posteriores al cierre, pero no en el día de cierre", () => {
    const compromisos: CasoAcreditacion["compromisos"] = [
      { areaId: "rrhh", fecha: ventana.cierre },
      { areaId: "capacitacion", fecha: "2026-12-04" },
    ];
    expect(compromisosFueraDeVentana(compromisos, ventana)).toEqual([compromisos[1]]);
    expect(compromisosFueraDeVentana(compromisos)).toEqual([]);
  });
});

describe("acciones de acreditación", () => {
  it("permite planificar en preliminar, sin cargar ni resolver", () => {
    expect(accionesDeCaso(caso)).toMatchObject({
      confirmar: true, descartar: true, vincular: true, comprometer: true, expediente: true, incidencia: true, cargar: false, resolver: false,
    });
  });

  it("bloquea edición en auditoría y habilita otro intento sobre el mismo ingreso si se observa", () => {
    const ingresado = { ...caso, estado: "confirmado" as const, ingresoId: "ing-1", ventanaId: ventana.id };
    expect(accionesDeCaso({ ...ingresado, estadoFolio: "en_auditoria" })).toMatchObject({
      comprometer: false, expediente: false, incidencia: false, cargar: false, resolver: true, reprogramar: false,
    });
    expect(accionesDeCaso({ ...ingresado, estadoFolio: "observado" })).toMatchObject({
      confirmar: false, descartar: false, vincular: false, expediente: true, cargar: true, resolver: false, reprogramar: true,
    });
    expect(Object.values(accionesDeCaso({ ...ingresado, estadoFolio: "acreditado" }))).not.toContain(true);
    expect(Object.values(accionesDeCaso({ ...ingresado, cancelado: true }))).not.toContain(true);
  });

  it("solo vincula sin ventana y exige reprogramación si ya tiene una", () => {
    expect(accionesDeCaso(caso)).toMatchObject({ vincular: true, reprogramar: false });
    expect(accionesDeCaso({ ...caso, ventanaId: ventana.id })).toMatchObject({ vincular: false, reprogramar: true });
  });

  it("requiere expediente, cuatro cursos cerrados y ventana abierta para cargar", () => {
    const tareas = Object.fromEntries(CURSO_IDS.map((curso) => [curso, { cerradaEl: ventana.apertura }])) as Ingreso["tareas"];
    const ingreso = { tareas, cancelado: false };
    const listo = { ...caso, estado: "confirmado" as const, ingresoId: "ing-1", expedienteListo: true };
    expect(bloqueosDeCarga(listo, ventana, ventana.apertura, ingreso)).toEqual([]);
    expect(bloqueosDeCarga(listo, ventana, "2026-11-27", ingreso)).toEqual([expect.stringContaining("abre")]);
    expect(bloqueosDeCarga({ ...listo, expedienteListo: false }, undefined, ventana.apertura, ingreso)).toEqual([
      expect.stringContaining("expediente"), expect.stringContaining("vincular"),
    ]);
    expect(bloqueosDeCarga(listo, ventana, ventana.apertura, {
      ...ingreso, tareas: { ...tareas, achs: { ...tareas.achs, cerradaEl: null } },
    })).toEqual([expect.stringContaining("cursos")]);
  });
});

describe("recorrido y resumen de casos", () => {
  const base = {
    id: "ac-1", nombre: "Ana", rut: "1-9", cargo: "Técnico instalador", proyectoId: "p", mandante: "Portal",
    estado: "seleccionado", estadoFolio: "pendiente", compromisos: [], historial: [],
  } as unknown as import("@/domain/acreditacion").CasoAcreditacion;

  it("marca la fecha de ingreso en espera hasta que mandante y preocupacional estén aprobados", async () => {
    const { pasosDeCaso, filtrarCasos, resumenCasos } = await import("../modelo");
    expect(pasosDeCaso(base).find((p) => p.id === "fecha")?.estado).toBe("espera");
    const listo = { ...base, validacionMandante: { resultado: "aprobada" as const }, preocupacional: { fecha: "2026-11-24", resultado: "aprobado" as const } };
    expect(pasosDeCaso(listo).find((p) => p.id === "fecha")?.estado).toBe("actual");
    const rechazado = { ...base, validacionMandante: { resultado: "rechazada" as const } };
    expect(pasosDeCaso(rechazado).find((p) => p.id === "mandante")?.estado).toBe("alerta");
    expect(filtrarCasos([base, { ...base, id: "x", cancelado: true }], "cerrados", "")).toHaveLength(1);
    expect(filtrarCasos([base], "todos", "portal")).toHaveLength(1);
    expect(resumenCasos([base], [], "2026-11-25", []).porAccion).toBe(1);
  });
});
