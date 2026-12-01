import { describe, expect, it } from "vitest";
import { altaSistemaRegistrada, lineaHabilitada } from "@/domain/frentes";
import { CABECERA_ENTREGAS } from "@/domain/importarEntregas";
import { ApiError } from "../../api";
import { crearMockApi } from "../mockApi";

const actor = { personaId: "jorge-munoz" };
const actorTi = { personaId: "felipe-contreras" };

describe("cobertura de datos históricos del mock", () => {
  const api = crearMockApi();
  const sols = api.store.solicitudes();
  it("conserva los estados abiertos de la semilla", () => {
    for (const e of ["nueva", "tomada", "en_preparacion", "lista"] as const) expect(sols.some((s) => s.estado === e), e).toBe(true);
  });
  it("conserva faltantes históricos", async () => {
    expect(sols.filter((s) => s.faltaStock).length).toBeGreaterThanOrEqual(2);
    expect((await api.getCatastro()).filas.filter((f) => f.faltante > 0).length).toBeGreaterThanOrEqual(3);
  });
  it("conserva solicitudes atrasadas y en espera de TI", () => {
    expect(sols.some((s) => s.estado === "nueva" && !s.enEspera && s.plazo.diasRestantes < 0)).toBe(true);
    expect(sols.some((s) => s.enEspera && s.plazo.texto === "En espera de TI")).toBe(true);
  });
  it("hay avisos de los tipos principales", async () => {
    const tipos = new Set((await api.listAvisos()).map((a) => a.tipo));
    for (const t of ["solicitud_atrasada", "falta_stock", "solicitud_por_vencer"] as const) expect(tipos.has(t), t).toBe(true);
  });
  it("es determinista", () => {
    const otra = crearMockApi();
    expect(otra.store.solicitudes()).toEqual(sols);
    expect(otra.store.stock).toEqual(api.store.stock);
  });
  it("reconoce el alta implícita de Suite histórica sin agregar fecha ni reabrir entregas", async () => {
    const ingreso = api.store.ingresos().find((i) => !i.cancelado && i.tareas.suite.cerradaEl)!;
    expect(altaSistemaRegistrada(ingreso)).toBe(true);
    const historica = await api.registrarAltaSistema(ingreso.id, actor);
    expect(historica.tareas.cuenta.altaSistemaEl).toBeUndefined();
    expect(historica.tareas.suite.cerradaEl).toBe(ingreso.tareas.suite.cerradaEl);
    const entregas = sols.flatMap((s) => s.lineas.filter((l) => l.estado === "entregada"));
    expect(entregas.length).toBeGreaterThan(0);
    expect(entregas.every((l) => !l.bloqueos.length)).toBe(true);
    expect(api.store.solicitudes()).toEqual(sols);
  });
});

async function escenario() {
  const api = crearMockApi();
  const ingreso = await api.crearIngreso({
    personaId: "daniela-rojas",
    tecnico: { nombre: "Técnico de prueba", rut: "12.345.678-5", cargo: "Técnico instalador" },
    proyectoId: "ftth-norte", diaD: api.store.hoy,
  });
  const solicitud = async (tipo: "epp" | "suite" | "herramientas") => (await api.listSolicitudes({ ingresoId: ingreso.id, tipo }))[0];
  const suite = await solicitud("suite");
  const epp = await solicitud("epp");
  const herramientas = await solicitud("herramientas");
  const registrar = () => api.registrarSolicitudSuite(suite.id, { ...actor, lineaId: suite.lineas[0].id });
  const confirmar = () => api.entregarLineas(suite.id, { ...actor, lineaIds: [suite.lineas[0].id] });
  const correo = async () => {
    await api.cerrarTarea({ ingresoId: ingreso.id, tareaDefId: "contrato", personaId: "daniela-rojas" });
    await api.cerrarTarea({ ingresoId: ingreso.id, tareaDefId: "cuenta", ...actorTi });
  };
  const confirmarSuite = async () => {
    await registrar();
    await correo();
    await api.registrarAltaSistema(ingreso.id, actor);
    return confirmar();
  };
  const csv = (...filas: string[]) => [CABECERA_ENTREGAS, ...filas].join("\n");
  const fila = (tipo: "epp" | "herramientas", estado = "completa") => `${ingreso.id},,${tipo},${estado},${api.store.hoy}`;
  const importar = (texto: string, confirmarFilas?: number[]) => api.importarEntregas({ ...actor, csv: texto, confirmarFilas });
  return { api, ingreso, suite, epp, herramientas, registrar, confirmar, correo, confirmarSuite, csv, fila, importar };
}

describe("Suite y confirmaciones externas", () => {
  it("conserva la dotación desde preaviso, pero no habilita EPP al solicitar Suite ni con solo correo y alta", async () => {
    const { api, ingreso, suite, epp, herramientas, registrar, confirmar, correo, csv, fila, importar } = await escenario();
    expect(ingreso.estado).toBe("preaviso");
    expect(epp.lineas[0].items.length).toBeGreaterThan(0);
    expect(herramientas.lineas[0].items.length).toBeGreaterThan(0);
    expect(lineaHabilitada(epp.lineas[0])).toBe(false);
    expect((await importar(csv(fila("epp")), [2]))[0]).toMatchObject({ resultado: "bloqueada", mensaje: /Suite/ });
    await expect(confirmar()).rejects.toMatchObject({ codigo: "linea_bloqueada" });
    await registrar();
    await registrar();
    expect((await api.getSolicitud(suite.id)).historial.filter((e) => e.texto.startsWith("Solicitud de Suite registrada"))).toHaveLength(1);
    expect((await api.getIngreso(ingreso.id)).tareas.suite).toMatchObject({ solicitadaEl: api.store.hoy, cerradaEl: null });
    expect((await api.getSolicitud(suite.id)).lineas[0].bloqueos.map((b) => b.tipo)).toEqual(["tarea", "alta_sistema"]);
    expect((await importar(csv(fila("epp", "parcial")), [2]))[0]).toMatchObject({ resultado: "bloqueada", mensaje: /Suite/ });
    await correo();
    await expect(confirmar()).rejects.toMatchObject({ codigo: "linea_bloqueada", message: /alta en sistema/ });
    const conAlta = await api.registrarAltaSistema(ingreso.id, actor);
    expect(conAlta.tareas.cuenta).toMatchObject({ cerradaEl: api.store.hoy, altaSistemaEl: api.store.hoy, altaSistemaPorId: actor.personaId });
    expect((await api.getSolicitud(suite.id)).accionesDisponibles).toContain("entregar");
    expect((await importar(csv(fila("epp")), [2]))[0]).toMatchObject({ resultado: "bloqueada", mensaje: /Suite/ });
    expect(lineaHabilitada((await api.getSolicitud(herramientas.id)).lineas[0])).toBe(false);
    expect((await confirmar()).estado).toBe("entregada");
    expect(lineaHabilitada((await api.getSolicitud(epp.id)).lineas[0])).toBe(true);
    expect((await api.getSolicitud(epp.id)).lineas[0].items).toEqual(epp.lineas[0].items);
    expect((await api.getIngreso(ingreso.id)).tareas.suite.cerradaEl).toBe(api.store.hoy);
  });

  it("valida el actor y registra el alta una sola vez sin cerrar ni duplicar el correo", async () => {
    const { api, ingreso, suite, registrar, confirmar } = await escenario();
    for (const personaId of ["", "no-existe", "daniela-rojas"]) {
      await expect(api.registrarAltaSistema(ingreso.id, { personaId })).rejects.toMatchObject({ codigo: "validacion" });
    }
    await expect(api.registrarAltaSistema("no-existe", actor)).rejects.toMatchObject({ codigo: "no_encontrado" });
    await registrar();
    const alta = await api.registrarAltaSistema(ingreso.id, actorTi);
    expect(alta.tareas.cuenta).toMatchObject({ altaSistemaEl: api.store.hoy, cerradaEl: null });
    expect(alta.resumen.nTareas).toBe(ingreso.resumen.nTareas);
    const repetida = await api.registrarAltaSistema(ingreso.id, actor);
    expect(repetida.tareas.cuenta.altaSistemaPorId).toBe(actorTi.personaId);
    expect((await api.getSolicitud(suite.id)).historial.filter((e) => e.texto.startsWith("Alta en sistema registrada"))).toHaveLength(1);
    await expect(confirmar()).rejects.toMatchObject({ codigo: "linea_bloqueada", message: /correo de TI/ });
    await api.cancelarIngreso(ingreso.id, "No ingresa", { personaId: "daniela-rojas" });
    await expect(api.registrarAltaSistema(ingreso.id, actor)).rejects.toMatchObject({ codigo: "transicion_invalida" });
  });

  it("Herramientas todavía requiere Suite confirmada si EPP y CAEM práctico ya están cerrados", async () => {
    const { api, ingreso, herramientas, confirmarSuite, csv, fila, importar } = await escenario();
    const hechos = api.store.ingresosHechos.get(ingreso.id)!;
    hechos.tareas.epp.cerradaEl = hechos.tareas.caemPr.cerradaEl = api.store.hoy;
    expect((await api.getSolicitud(herramientas.id)).lineas[0].bloqueos.map((b) => b.tipo)).toEqual(["suite_confirmada"]);
    expect((await importar(csv(fila("herramientas")), [2]))[0]).toMatchObject({ resultado: "bloqueada", mensaje: /Suite/ });
    await confirmarSuite();
    expect(lineaHabilitada((await api.getSolicitud(herramientas.id)).lineas[0])).toBe(true);
    expect((await importar(csv(fila("herramientas")), [2]))[0].resultado).toBe("aplicada");
  });

  it("no guarda al previsualizar, preserva parciales, y aplica una sola vez la entrega completa", async () => {
    const { api, ingreso, epp, confirmarSuite, csv, fila, importar } = await escenario();
    await confirmarSuite();
    const hechos = api.store.ingresosHechos.get(ingreso.id)!;
    hechos.tareas.caemOn.cerradaEl = api.store.hoy;
    const parcial = csv(fila("epp", "parcial"));
    const stock = structuredClone(api.store.stock);
    expect((await importar(parcial))[0].resultado).toBe("aplicable");
    expect((await api.getSolicitud(epp.id)).lineas[0].entregaParcialEl).toBeUndefined();
    expect((await importar(parcial, [2]))[0].resultado).toBe("aplicada");
    expect((await api.getSolicitud(epp.id)).lineas[0]).toMatchObject({ entregaParcialEl: api.store.hoy, entregadaEl: null });
    expect((await api.getIngreso(ingreso.id)).tareas.caemPr.bloqueadaPor).toContain("epp");
    expect((await importar(csv(fila("herramientas")), [2]))[0].mensaje).toMatch(/EPP.*CAEM/);
    expect((await importar(csv(fila("epp")), [2]))[0].resultado).toBe("aplicada");
    let detalle = await api.getSolicitud(epp.id);
    const eventos = detalle.historial.length;
    expect(detalle.estado).toBe("entregada");
    expect((await api.getIngreso(ingreso.id)).tareas.caemPr.bloqueadaPor).not.toContain("epp");
    expect((await importar(csv(fila("epp")), [2]))[0].resultado).toBe("sin_cambios");
    detalle = await api.getSolicitud(epp.id);
    expect(detalle.historial).toHaveLength(eventos);
    expect((await importar(csv(fila("herramientas")), [2]))[0]).toMatchObject({ resultado: "bloqueada", mensaje: /CAEM/ });
    hechos.tareas.caemPr.cerradaEl = api.store.hoy;
    expect((await importar(csv(fila("herramientas")), [2]))[0].resultado).toBe("aplicada");
    expect((await api.getIngreso(ingreso.id)).tareas.herr.cerradaEl).toBe(api.store.hoy);
    expect(api.store.stock).toEqual(stock);
  });

  it("identifica por RUT, reporta inválidos y revalida antes de confirmar", async () => {
    const { api, ingreso, confirmarSuite, csv, fila, importar } = await escenario();
    await confirmarSuite();
    const texto = csv(
      `,${ingreso.tecnico.rut},epp,completa,${api.store.hoy}`,
      `no-existe,,epp,completa,${api.store.hoy}`,
      fila("epp", "despachada"),
      `${ingreso.id},,herramientas,completa,2026-02-30`,
    );
    expect((await importar(texto)).map((r) => r.resultado)).toEqual(["aplicable", "invalida", "invalida", "invalida"]);
    expect((await importar(csv(fila("epp"), fila("epp", "parcial")))).map((r) => r.resultado)).toEqual(["invalida", "invalida"]);
    expect((await importar(csv(fila("epp"), fila("epp", "parcial")), [2]))[0].resultado).toBe("invalida");
    await expect(api.importarEntregas({ personaId: "daniela-rojas", csv: texto })).rejects.toMatchObject({ codigo: "validacion" });
    await api.cancelarIngreso(ingreso.id, "No ingresa", { personaId: "daniela-rojas" });
    expect((await importar(texto, [2]))[0].resultado).toBe("invalida");
  });

  it("no ofrece un atajo mediante entrega manual, reservas o ajustes de inventario", async () => {
    const { api, epp, registrar } = await escenario();
    await registrar();
    await expect(api.entregarLineas(epp.id, { ...actor, lineaIds: [epp.lineas[0].id] })).rejects.toMatchObject({ codigo: "transicion_invalida" });
    await expect(api.actualizarItems(epp.id, { ...actor, itemIds: [epp.lineas[0].items[0].id], estado: "reservado" })).rejects.toMatchObject({ codigo: "transicion_invalida" });
    await expect(api.ajustarStock("casco", { ...actor, enBodega: 10 })).rejects.toMatchObject({ codigo: "transicion_invalida" });
  });
});

describe("contrato común de la API", () => {
  it("maneja solicitudes inexistentes, comentarios inválidos y conflictos", async () => {
    const api = crearMockApi();
    await expect(api.getSolicitud("SOL-9999")).rejects.toBeInstanceOf(ApiError);
    await expect(api.comentarSolicitud("SOL-0001", { ...actor, texto: "  " })).rejects.toMatchObject({ codigo: "validacion" });
    const [s] = await api.listSolicitudes({ estados: ["nueva"] });
    await api.tomarSolicitud(s.id, actor);
    await expect(api.tomarSolicitud(s.id, { personaId: "camila-vera" })).rejects.toMatchObject({ codigo: "conflicto" });
    const d = await api.comentarSolicitud(s.id, { ...actor, texto: "Revisado" });
    expect(d.historial[0].tipo).toBe("comentario");
  });

  it("devuelve copias, no referencias del store", async () => {
    const api = crearMockApi();
    const a = await api.getIngreso("ing-01");
    a.tecnico.nombre = "Otro";
    expect((await api.getIngreso("ing-01")).tecnico.nombre).toBe("Matías Araya");
  });
});
