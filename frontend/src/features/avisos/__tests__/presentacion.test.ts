import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { claves } from "@/services/queries";
import { ApiProvider } from "@/services/ApiProvider";
import { crearMockApi } from "@/services/mock/mockApi";
import { BloqueLogistica } from "../BloqueLogistica";
import { IndicadorAvisos } from "../IndicadorAvisos";
import { LogisticaDelTecnico } from "../LogisticaDelTecnico";
import { CLAVE_AVISOS_VISTOS } from "../useAvisosVistos";

async function preparar() {
  const api = crearMockApi();
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  cliente.setQueryData(claves.contexto(), await api.getContexto());
  function renderizar(contenido: ReactNode) {
    return renderToStaticMarkup(createElement(QueryClientProvider, { client: cliente, children:
      createElement(ApiProvider, { api, children:
        createElement(StaticRouter, { location: "/jefatura/resumen?proyecto=ftth-norte&grupo=g11-16&tecnico=ing-01", children: contenido }),
      }),
    }));
  }
  return { api, cliente, renderizar };
}

beforeEach(() => vi.stubGlobal("localStorage", { getItem: () => null }));
afterEach(() => vi.unstubAllGlobals());

describe("renderizado de las integraciones del paquete D", () => {
  it("el contador diferencia avisos nuevos de vistos persistidos", async () => {
    const { api, cliente, renderizar } = await preparar();
    const avisos = await api.listAvisos();
    expect(avisos.length).toBeGreaterThan(1);
    cliente.setQueryData(claves.avisos(), avisos);
    vi.stubGlobal("localStorage", { getItem: (clave: string) => clave === CLAVE_AVISOS_VISTOS ? JSON.stringify([avisos[0].id]) : null });
    const html = renderizar(createElement(IndicadorAvisos));
    expect(html).toContain(`${avisos.length - 1} nuevos`);
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("pendiente)");
    cliente.clear();
  });

  it("el bloque presenta indicadores, plazo, etapa y enlaces de lectura con los filtros intactos", async () => {
    const { api, cliente, renderizar } = await preparar();
    const base = (await api.listSolicitudes({ soloConFaltaStock: true }))[0];
    const filtro = { proyectoId: base.proyectoId, grupoId: base.grupoId };
    const resumen = await api.getResumenLogistica(filtro);
    cliente.setQueryData(claves.resumenLogistica(filtro), resumen);
    cliente.setQueryData(claves.avisos(filtro), await api.listAvisos(filtro));
    cliente.setQueryData(claves.solicitudes(filtro), await api.listSolicitudes(filtro));
    cliente.setQueryData(claves.actividad({ ...filtro, limite: 5 }), await api.listActividadLogistica({ ...filtro, limite: 5 }));
    const html = renderizar(createElement(BloqueLogistica, filtro));
    for (const texto of ["Sin tomar", "Atrasadas", "Con falta de stock", "Abiertas", "Últimos movimientos", "Ver solicitud", "En preparación"]) expect(html).toContain(texto);
    expect(html).toContain(`/jefatura/solicitudes/${base.id}?proyecto=ftth-norte&amp;grupo=g11-16`);
    expect(html).not.toContain("tecnico=");
    expect(html).not.toContain("Cargando");
    cliente.clear();
  });

  it("la ficha presenta tres tipos y muestra solo los faltantes de la línea del técnico", async () => {
    const { api, cliente, renderizar } = await preparar();
    const base = (await api.listSolicitudes({ tipo: "epp", estados: ["nueva"] })).find((s) => s.modalidad === "grupal")!;
    const [afectada, otra] = base.lineas;
    await api.tomarSolicitud(base.id, { personaId: "jorge-munoz" });
    await api.actualizarItems(base.id, { personaId: "jorge-munoz", itemIds: [afectada.items[0].id], estado: "faltante", nota: "Llega el 18 nov" });
    for (const linea of [afectada, otra]) {
      const ingreso = await api.getIngreso(linea.ingresoId);
      cliente.setQueryData(claves.solicitudes({ ingresoId: ingreso.id }), await api.listSolicitudes({ ingresoId: ingreso.id }));
      const html = renderizar(createElement(LogisticaDelTecnico, { ingreso }));
      for (const texto of ["EPP", "Suite", "Herramientas", "Tomada por Jorge Muñoz", "Ver solicitud"]) expect(html).toContain(texto);
      expect(html.includes("Llega el 18 nov")).toBe(linea.id === afectada.id);
      expect(html).not.toContain("Cargando");
    }
    cliente.clear();
  });
});
