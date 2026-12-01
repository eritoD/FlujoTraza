import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { CasoAcreditacion, VentanaFolio } from "@/domain/acreditacion";
import { DetalleCaso } from "../DetalleCaso";

const ventana: VentanaFolio = { id: "f-1", mandante: "Portal", apertura: "2026-11-27", cierre: "2026-12-01" };
const preliminar: CasoAcreditacion = {
  id: "ac-1", nombre: "Ana Soto", rut: "12.345.678-5", cargo: "Técnico instalador", proyectoId: "pr-1",
  mandante: "Portal", estado: "seleccionado", estadoFolio: "pendiente", ventanaId: ventana.id,
  fechaTentativa: "2026-11-30", compromisos: [{ areaId: "rrhh", fecha: "2026-12-02" }], historial: [],
};

function renderCaso(caso: CasoAcreditacion, ventanas = [ventana]) {
  return renderToStaticMarkup(
    createElement(StaticRouter, { location: "/acreditacion" }, createElement(DetalleCaso, {
      caso, ventanas, avisos: [], proyecto: "Proyecto",
      hoy: "2026-11-25", feriados: [], reintentarIngresos: vi.fn(), enviar: vi.fn(), ocupado: false,
    })),
  );
}

describe("DetalleCaso", () => {
  it("muestra el compromiso fuera de plazo y permite confirmar sin inventar una ficha RRHH preliminar", () => {
    const html = renderCaso(preliminar);
    expect(html).toContain("Fecha tentativa");
    expect(html).toContain("Supera el cierre");
    expect(html).toContain("Confirmar fecha y crear ingreso");
    expect(html).toContain("Guardar compromiso");
    expect(html).toContain("Descartar este caso preliminar");
    expect(html).not.toContain("Abrir ficha RRHH");
    expect(html).not.toContain("Registrar carga e iniciar auditoría");
  });

  it("vincula la ficha real y explica por qué una ventana futura no permite cargar", () => {
    const html = renderCaso({ ...preliminar, estado: "confirmado", ingresoId: "ing-1" });
    expect(html).toContain('href="/rrhh/personas/ing-1"');
    expect(html).toContain("La ventana abre el");
    expect(html).toContain("Marcar todos los documentos como recibidos");
    expect(html).not.toContain("Descartar este caso preliminar");
    expect(html).toMatch(/<button type="submit"[^>]+disabled=""[^>]*>Registrar carga e iniciar auditoría/);
  });

  it("muestra el recorrido, el siguiente paso y bloquea confirmar sin mandante ni preocupacional", () => {
    const html = renderCaso(preliminar);
    expect(html).toContain("Recorrido del caso");
    expect(html).toContain("Falta: mandante, documentos, preocupacional");
    expect(html).toContain("El mandante debe aprobar a la persona.");
    expect(html).toMatch(/<button type="submit"[^>]+disabled=""[^>]*>Confirmar fecha y crear ingreso/);
    const listo = renderCaso({
      ...preliminar, validacionMandante: { resultado: "aprobada" }, preocupacional: { fecha: "2026-11-24", resultado: "aprobado" },
      documentosEntregados: ["cedula", "antecedentes", "afp_salud", "estudios", "licencia"],
    });
    expect(listo).toContain("Confirmar la fecha de ingreso");
    expect(listo).not.toMatch(/<button type="submit"[^>]+disabled=""[^>]*>Confirmar fecha y crear ingreso/);
  });

  it("solo ofrece resolución en auditoría", () => {
    const html = renderCaso({ ...preliminar, estado: "confirmado", ingresoId: "ing-1", estadoFolio: "en_auditoria" });
    expect(html).toContain("Guardar resultado");
    expect(html).not.toContain("Marcar todos los documentos como recibidos");
    expect(html).not.toContain("Registrar incidencia antes de la carga");
  });

  it("muestra un caso descartado como registro de solo lectura", () => {
    const html = renderCaso({ ...preliminar, cancelado: true });
    expect(html).toContain("Selección descartada");
    expect(html).not.toContain("Descartar este caso preliminar");
    expect(html).not.toContain("Confirmar fecha y crear ingreso");
    expect(html).not.toContain("Guardar compromiso");
  });

  it("distingue vincular por primera vez de reprogramar una ventana con motivo", () => {
    const otra = { ...ventana, id: "f-2", apertura: "2026-12-10", cierre: "2026-12-12" };
    const sinVentana = renderCaso({ ...preliminar, ventanaId: undefined }, [ventana, otra]);
    expect(sinVentana).toContain("Vincular ventana");
    expect(sinVentana).not.toContain("Reprogramar ventana");
    const vinculada = renderCaso(preliminar, [ventana, otra]);
    expect(vinculada).not.toContain("Vincular ventana");
    expect(vinculada).toContain("Reprogramar ventana");
    expect(vinculada).toContain("Motivo de reprogramación");
  });
});
