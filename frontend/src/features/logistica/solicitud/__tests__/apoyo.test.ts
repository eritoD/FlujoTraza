import { describe, expect, it } from "vitest";
import { textoFrente } from "@/domain/frentes";
import { CABECERA_ENTREGAS } from "@/domain/importarEntregas";
import { ApiError } from "@/services/api";
import { crearMockApi } from "@/services/mock/mockApi";
import { consolidar, mensajeAccion, resumenQueSePide, textoEspera, tituloSolicitud } from "../apoyo";

const actor = { personaId: "jorge-munoz" };

describe("textos", () => {
  it("explica la espera por área", () => {
    expect(textoEspera(["cuenta"])).toBe("Espera a TI: Cuenta y correo");
    expect(textoEspera(["epp", "caemOn"])).toBe("Espera a Logística: EPP por talla · Espera a Capacitación: CAEM online");
  });

  it("traduce los errores del servicio a frases claras", () => {
    expect(mensajeAccion(new ApiError("conflicto", "Camila Vera ya tomó esta solicitud."))).toMatch(/^Camila Vera ya tomó/);
    expect(mensajeAccion(new ApiError("linea_bloqueada", "Espera.", { bloqueadaPor: ["cuenta"] }))).toContain("Espera a TI: Cuenta y correo");
    expect(mensajeAccion(new ApiError("red", "fetch failed"))).toMatch(/conexión/);
  });
});

it("en una solicitud grupal solo avanza el técnico con entrega identificada", async () => {
  const api = crearMockApi();
  const [base] = (await api.listSolicitudes({ tipo: "epp", estados: ["nueva"] })).filter((s) => s.modalidad === "grupal");
  expect(tituloSolicitud(base)).toMatch(/^EPP para \d+ técnicos$/);
  expect(resumenQueSePide(base)).toMatch(/técnicos · \d+ unidades$/);
  expect(consolidar(base, api.store.contexto.catalogo).length).toBeGreaterThan(0);
  const activos = base.lineas.filter((l) => l.estado !== "anulada");
  const [primero, segundo] = activos;
  const [suite] = await api.listSolicitudes({ tipo: "suite", ingresoId: primero.ingresoId });
  const primeraSuite = suite.lineas.find((l) => l.ingresoId === primero.ingresoId)!;
  if (primeraSuite.estado !== "entregada") {
    const hechos = api.store.ingresosHechos.get(primero.ingresoId)!;
    hechos.tareas.cuenta.cerradaEl ??= api.store.hoy;
    await api.registrarAltaSistema(primero.ingresoId, actor);
    await api.registrarSolicitudSuite(suite.id, { ...actor, lineaId: primeraSuite.id });
    await api.entregarLineas(suite.id, { ...actor, lineaIds: [primeraSuite.id] });
  }
  const csv = [CABECERA_ENTREGAS, ...activos.map((l) => `${l.ingresoId},,epp,completa,${api.store.hoy}`)].join("\n");
  const [r] = await api.importarEntregas({ ...actor, csv, confirmarFilas: [2] });
  expect(r.resultado).toBe("aplicada");
  const d = await api.getSolicitud(base.id);
  expect(d.estado).not.toBe("entregada");
  expect(textoFrente(d.lineas.find((l) => l.id === primero.id)!)).toBe("Entrega completa");
  expect(d.lineas.find((l) => l.id === segundo.id)?.entregadaEl).toBeNull();
});
