import { describe, expect, it } from "vitest";
import { crearStore } from "@/services/mock/store";
import {
  agruparPorSemana,
  asistenciaVigente,
  bloqueosCaemPractico,
  historialCurso,
  metricasCapacitacion,
  resumenSesion,
  semanaDe,
  sumarSemanas,
} from "../capacitacion";
import { CURSO_IDS } from "../constantes";
import { statsArea } from "../metricas";
import type { SesionCurso } from "../types";

describe("semanas hábiles", () => {
  it("semana de un miércoles", () => {
    const s = semanaDe("2026-11-11");
    expect(s).toMatchObject({ inicio: "2026-11-09", fin: "2026-11-13", etiqueta: "9–13 nov" });
    expect(s.dias).toEqual(["2026-11-09", "2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13"]);
  });
  it("sábado y domingo pasan a la semana siguiente", () => {
    expect(semanaDe("2026-11-14").inicio).toBe("2026-11-16");
    expect(semanaDe("2026-11-15").inicio).toBe("2026-11-16");
    expect(semanaDe("2026-11-16").inicio).toBe("2026-11-16");
  });
  it("etiqueta con cambio de mes y navegación", () => {
    expect(semanaDe("2026-12-02").etiqueta).toBe("30 nov – 4 dic");
    expect(sumarSemanas("2026-11-11", 1).inicio).toBe("2026-11-16");
    expect(sumarSemanas(semanaDe("2026-11-11"), -2).inicio).toBe("2026-10-26");
  });
  it("agrupa sesiones por semana en orden", () => {
    const s = (id: string, fecha: string): SesionCurso => ({
      id, cursoId: "achs", grupoId: "g", fecha, horaInicio: "09:00", horaFin: "10:00", lugar: "x", modalidad: "presencial", encargadoId: "p", cupo: 5, inscritos: [],
    });
    const g = agruparPorSemana([s("b", "2026-11-17"), s("a", "2026-11-10"), s("c", "2026-11-12")]);
    expect(g.map((x) => [x.semana.inicio, x.sesiones.map((y) => y.id)])).toEqual([
      ["2026-11-09", ["a", "c"]],
      ["2026-11-16", ["b"]],
    ]);
  });
});

describe("sesiones de ejemplo y asistencia", () => {
  const store = crearStore();
  const ingresos = store.ingresos();
  const sesiones = store.sesiones();

  it("cada curso cerrado tiene un único aprobado, en una sesión con la fecha de cierre", () => {
    for (const i of ingresos.filter((x) => !x.cancelado)) {
      for (const c of CURSO_IDS) {
        const h = historialCurso(sesiones, i.id, c);
        const aprobados = h.filter((x) => x.asistencia.estado === "aprobado");
        const vigentes = h.filter((x) => ["inscrito", "asistio", "aprobado"].includes(x.asistencia.estado));
        expect(vigentes.length, `${i.id} ${c}`).toBeLessThanOrEqual(1);
        if (i.tareas[c].cerradaEl) {
          expect(aprobados).toHaveLength(1);
          expect(aprobados[0].sesion.fecha).toBe(i.tareas[c].cerradaEl);
        } else {
          expect(aprobados).toHaveLength(0);
        }
        for (const r of h.filter((x) => x.asistencia.estado === "reprogramado")) {
          expect(sesiones.some((s) => s.id === r.asistencia.reprogramadaA)).toBe(true);
        }
      }
    }
  });
  it("los cancelados no aparecen y el cupo cubre lo ocupado", () => {
    const cancelados = new Set(ingresos.filter((i) => i.cancelado).map((i) => i.id));
    for (const s of sesiones) {
      expect(s.inscritos.some((a) => cancelados.has(a.ingresoId))).toBe(false);
      expect(resumenSesion(s, store.hoy).ocupados).toBeLessThanOrEqual(s.cupo);
    }
  });
  it("hay sesiones del día con asistencia por registrar y reprogramaciones por atraso", () => {
    const hoy = sesiones.filter((s) => s.fecha === store.hoy);
    expect(hoy.some((s) => resumenSesion(s, store.hoy).sinRegistrar > 0)).toBe(true);
    expect(sesiones.some((s) => s.inscritos.some((a) => a.estado === "reprogramado"))).toBe(true);
  });
  it("asistenciaVigente devuelve la inscripción abierta", () => {
    const i = ingresos.find((x) => x.grupoId === "g11-23")!;
    const v = asistenciaVigente(sesiones, i.id, "caemPr")!;
    expect(v.sesion.id).toBe("ses-g11-23-caemPr");
    expect(v.asistencia.estado).toBe("inscrito");
  });
  it("es determinista", () => {
    expect(JSON.stringify(crearStore().sesiones())).toBe(JSON.stringify(sesiones));
  });
});

describe("bloqueos del CAEM práctico", () => {
  const store = crearStore();
  const ingresos = store.ingresos();
  const b = bloqueosCaemPractico(ingresos, store.hoy);

  it("incluye solo vigentes con el CAEM práctico bloqueado, del más urgente al menos", () => {
    expect(b.length).toBeGreaterThan(0);
    for (const x of b) {
      const i = ingresos.find((y) => y.id === x.ingresoId)!;
      expect(i.cancelado).toBe(false);
      expect(i.tareas.caemPr.estado).toBe("bloqueada");
      expect(x.causas.map((c) => c.tareaDefId)).toEqual(i.tareas.caemPr.bloqueadaPor.filter((d) => d === "epp" || d === "caemOn"));
    }
    expect(b.map((x) => x.diasParaCaem)).toEqual([...b.map((x) => x.diasParaCaem)].sort((p, q) => p - q));
  });
  it("falta EPP → Logística, con solicitud y atraso; CAEM mañana = crítico", () => {
    const criticos = b.filter((x) => x.nivel === "crit");
    expect(criticos.length).toBeGreaterThan(0);
    const epp = criticos[0].causas.find((c) => c.tareaDefId === "epp")!;
    expect(epp.areaId).toBe("logistica");
    expect(epp.solicitudId).toMatch(/^SOL-/);
    expect(epp.atraso).toBeGreaterThan(0);
    const online = b.flatMap((x) => x.causas).find((c) => c.tareaDefId === "caemOn")!;
    expect(online.areaId).toBe("capacitacion");
    expect(online.solicitudId).toBeUndefined();
  });
});

describe("métricas de Capacitación", () => {
  const store = crearStore();
  const ingresos = store.ingresos();
  const vigentes = ingresos.filter((i) => !i.cancelado);
  const m = metricasCapacitacion(ingresos, store.sesiones(), store.hoy);

  it("cursos + agenda = cumplimiento del área (118 / 133)", () => {
    const area = statsArea(vigentes, "capacitacion", store.hoy);
    const agenda = vigentes.filter((i) => i.tareas.agenda.plazo <= store.hoy);
    const agendaOk = agenda.filter((i) => i.tareas.agenda.estado === "ok").length;
    expect(m.cursos.aTiempo + agendaOk).toBe(area.onTime);
    expect(m.cursos.exigibles + agenda.length).toBe(area.vencibles);
    expect([area.onTime, area.vencibles]).toEqual([118, 133]);
  });
  it("reprogramaciones e inducción", () => {
    const reprogramadas = store.sesiones().flatMap((s) => s.inscritos).filter((a) => a.estado === "reprogramado").length;
    expect(m.reprogramaciones).toBe(reprogramadas);
    expect(m.induccion.terminados).toBe(vigentes.filter((i) => i.tareas.facil.cerradaEl && i.tareas.caemPr.cerradaEl).length);
    expect(m.induccion.meta).toBe(4);
    expect(m.induccion.promedioDias).toBeGreaterThanOrEqual(4);
  });
  it("asistencia: presentes / registradas, y pendientes de registrar", () => {
    expect(m.asistencia.registradas).toBe(m.asistencia.presentes + m.asistencia.ausentes);
    expect(m.asistencia.sinRegistrar).toBeGreaterThan(0);
  });
});
