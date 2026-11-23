/**
 * v2 (paquete B): RRHH y Capacitación en el mock. Altas de ingreso, ficha, cierre de tareas, cancelación,
 * asistencia, reprogramación y creación de sesiones, con sus casos borde.
 */
import { describe, expect, it } from "vitest";
import { asistenciaVigente } from "@/domain/capacitacion";
import { etapaRrhh } from "@/domain/rrhh";
import type { Ingreso } from "@/domain/types";
import { ApiError, type NuevoIngresoInput } from "../../api";
import { crearMockApi } from "../mockApi";

const HOY = "2026-11-12";
const rrhh = { personaId: "daniela-rojas" };
const cap = { personaId: "marcela-fuentes" };
const bodega = { personaId: "jorge-munoz" };

const nuevo = (cambios: Partial<NuevoIngresoInput> = {}): NuevoIngresoInput & { personaId: string } => ({
  tecnico: {
    nombre: "Nuevo Técnico",
    rut: "10000013-k",
    cargo: "Técnico instalador",
    telefono: "+56 9 1111 2222",
    email: "nuevo@correo.cl",
    contactoEmergencia: { nombre: "Ana Técnico", telefono: "+56 9 3333 4444" },
    tallas: { calzado: 42, ropa: "L" },
  },
  proyectoId: "ftth-norte",
  diaD: "2026-12-07",
  ...cambios,
  ...rrhh,
});

async function codigo(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    if (e instanceof ApiError) return e.codigo;
    throw e;
  }
  return "ok";
}

describe("crearIngreso", () => {
  it("con Día D nuevo crea el grupo, las 15 tareas, 3 solicitudes nuevas y 4 sesiones", async () => {
    const api = crearMockApi();
    const antes = (await api.listSolicitudes()).length;
    const i = await api.crearIngreso(nuevo());
    expect(i.id).toBe("ing-38");
    expect(i.tecnico.rut).toBe("10.000.013-K");
    expect(i.estado).toBe("preaviso");
    expect(etapaRrhh(i)).toBe("preaviso");
    expect(i.preAviso).toBe(HOY);
    expect(Object.keys(i.tareas)).toHaveLength(15);
    expect(i.tareas.contrato.plazo).toBe("2026-12-02");
    expect(i.tareas.contrato.responsableId).toBe("daniela-rojas");
    expect(i.tareas.epp.responsableId).toBe("jorge-munoz");

    const ctx = await api.getContexto();
    const g = ctx.grupos.find((x) => x.id === i.grupoId)!;
    expect(g).toEqual({ id: "g12-7", nombre: "Ingreso 7 dic", diaD: "2026-12-07" });
    expect(ctx.grupos.map((x) => x.diaD)).toEqual([...ctx.grupos.map((x) => x.diaD)].sort());

    const sols = await api.listSolicitudes({ ingresoId: i.id });
    expect(sols).toHaveLength(3);
    expect((await api.listSolicitudes()).length).toBe(antes + 3);
    for (const s of sols) {
      expect(s.estado).toBe("nueva");
      expect(s.creadaEl).toBe(HOY);
      expect(s.solicitanteId).toBe("carolina-mendez");
      expect(i.tareas[s.tareaDefId].solicitudId).toBe(s.id);
    }
    expect(sols.find((s) => s.tipo === "epp")!.lineas[0].items.find((x) => x.itemId === "zapatos-seguridad")!.skuId).toBe("zapatos-seguridad:42");

    const ses = await api.listSesiones({ ingresoId: i.id });
    expect(ses.map((s) => [s.cursoId, s.fecha, s.grupoId])).toEqual([
      ["achs", "2026-12-08", "g12-7"],
      ["caemOn", "2026-12-09", "g12-7"],
      ["facil", "2026-12-10", "g12-7"],
      ["caemPr", "2026-12-11", "g12-7"],
    ]);
  });

  it("con Día D de un grupo existente se suma al grupo, a sus solicitudes abiertas y a sus sesiones", async () => {
    const api = crearMockApi();
    const companero = (await api.listIngresos({ grupoId: "g11-23" }))[0];
    const abiertas = (await api.listSolicitudes({ grupoId: "g11-23", proyectoId: companero.proyectoId, soloAbiertas: true }));
    const nSol = (await api.listSolicitudes()).length;
    const gruposAntes = (await api.getContexto()).grupos.length;
    const i = await api.crearIngreso(nuevo({ diaD: "2026-11-23", proyectoId: companero.proyectoId }));
    expect(i.grupoId).toBe("g11-23");
    expect((await api.getContexto()).grupos).toHaveLength(gruposAntes);
    // Cada tipo con solicitud abierta recibe una línea; los demás crean solicitud nueva.
    expect((await api.listSolicitudes()).length).toBe(nSol + 3 - abiertas.length);
    for (const s of abiertas) {
      const d = await api.getSolicitud(s.id);
      expect(d.lineas.some((l) => l.ingresoId === i.id)).toBe(true);
      expect(d.historial[0].tipo).toBe("linea_agregada");
      expect(d.estado).not.toBe("lista");
    }
    const ses = await api.listSesiones({ ingresoId: i.id });
    expect(ses.map((s) => s.id)).toEqual(["ses-g11-23-achs", "ses-g11-23-caemOn", "ses-g11-23-facil", "ses-g11-23-caemPr"]);
  });

  it("valida RUT (dígito y duplicado), Día D y pre-aviso con detalle por campo", async () => {
    const api = crearMockApi();
    const rutExistente = (await api.getIngreso("ing-01")).tecnico.rut;
    const casos: [Partial<NuevoIngresoInput>, string][] = [
      [{ tecnico: { ...nuevo().tecnico, rut: "10000013-1" } }, "rut"],
      [{ tecnico: { ...nuevo().tecnico, rut: rutExistente.replace(/\./g, "") } }, "rut"],
      [{ diaD: "2026-12-05" }, "diaD"],
      [{ diaD: "2026-11-11" }, "diaD"],
      [{ preAviso: "2026-11-13" }, "preAviso"],
      [{ proyectoId: "no-existe" }, "proyectoId"],
    ];
    for (const [cambio, campo] of casos) {
      const err = await api.crearIngreso(nuevo(cambio)).catch((e) => e);
      expect(err, campo).toBeInstanceOf(ApiError);
      expect(err.codigo).toBe("validacion");
      expect(Object.keys(err.detalle.campos)).toContain(campo);
    }
    expect((await api.listIngresos()).length).toBe(37);
  });

  it("un RUT de un ingreso cancelado se puede reutilizar", async () => {
    const api = crearMockApi();
    const cancelado = (await api.listIngresos()).find((i) => i.cancelado)!;
    const i = await api.crearIngreso(nuevo({ tecnico: { ...nuevo().tecnico, rut: cancelado.tecnico.rut } }));
    expect(i.tecnico.rut).toBe(cancelado.tecnico.rut);
  });
});

describe("ficha y tallas por definir", () => {
  it("sin tallas el EPP queda por definir, no entra al catastro y no se reserva; al completar se recalcula", async () => {
    const api = crearMockApi();
    const t = nuevo().tecnico;
    const i = await api.crearIngreso(nuevo({ tecnico: { nombre: t.nombre, rut: t.rut, cargo: t.cargo } }));
    expect(i.tecnico.tallas).toEqual({ calzado: null, ropa: null });
    expect(i.tecnico.telefono).toBe("");
    const epp = (await api.listSolicitudes({ ingresoId: i.id, tipo: "epp" }))[0];
    const zapatos = epp.lineas[0].items.find((x) => x.itemId === "zapatos-seguridad")!;
    expect(zapatos).toMatchObject({ talla: "por definir", skuId: "zapatos-seguridad:por-definir" });
    expect((await api.getCatastro()).filas.some((f) => f.skuId.endsWith(":por-definir"))).toBe(false);

    await api.tomarSolicitud(epp.id, bodega);
    const err = await api.actualizarItems(epp.id, { ...bodega, itemIds: [zapatos.id], estado: "reservado" }).catch((e) => e);
    expect(err.codigo).toBe("validacion");
    expect(err.message).toMatch(/talla/);

    const casco = epp.lineas[0].items.find((x) => x.itemId === "casco")!;
    await api.ajustarStock("casco", { ...bodega, enBodega: 99 });
    await api.actualizarItems(epp.id, { ...bodega, itemIds: [casco.id], estado: "reservado" });

    const act = await api.actualizarTecnico(i.id, { ...rrhh, tallas: { calzado: 41, ropa: "M" }, telefono: "+56 9 5555 6666" });
    expect(act.tecnico.tallas).toEqual({ calzado: 41, ropa: "M" });
    expect(act.tecnico.telefono).toBe("+56 9 5555 6666");
    const d = await api.getSolicitud(epp.id);
    const items = d.lineas[0].items;
    expect(items.find((x) => x.itemId === "zapatos-seguridad")!.skuId).toBe("zapatos-seguridad:41");
    expect(items.find((x) => x.itemId === "ropa-trabajo")!.skuId).toBe("ropa-trabajo:M");
    expect(items.find((x) => x.itemId === "casco")!.estado).toBe("reservado"); // lo que no cambia conserva su estado
    expect(d.lineas[0].tecnico.tallas.calzado).toBe(41);
    expect(d.historial[0].tipo).toBe("linea_actualizada");
    expect((await api.getCatastro()).filas.some((f) => f.skuId === "zapatos-seguridad:41")).toBe(true);
  });

  it("valida cambios de ficha y rechaza fichas de ingresos cancelados", async () => {
    const api = crearMockApi();
    expect(await codigo(api.actualizarTecnico("ing-01", { ...rrhh, email: "malo" }))).toBe("validacion");
    expect(await codigo(api.actualizarTecnico("ing-01", { ...rrhh, rut: (await api.getIngreso("ing-02")).tecnico.rut }))).toBe("validacion");
    const cancelado = (await api.listIngresos()).find((i) => i.cancelado)!;
    expect(await codigo(api.actualizarTecnico(cancelado.id, { ...rrhh, telefono: "+56 9 1234 5678" }))).toBe("transicion_invalida");
    expect(await codigo(api.actualizarTecnico("ing-99", { ...rrhh, telefono: "+56 9 1234 5678" }))).toBe("no_encontrado");
    // Vaciar el contacto lo deja como dato faltante.
    const i = await api.actualizarTecnico("ing-01", { ...rrhh, contactoEmergencia: { nombre: "", telefono: "" } });
    expect(i.tecnico.contactoEmergencia).toBeUndefined();
  });
});

describe("cerrarTarea", () => {
  it("cierra contrato y deja de estar en pre-aviso; rechaza Logística, repetidas, futuras y bloqueadas", async () => {
    const api = crearMockApi();
    const i = await api.crearIngreso(nuevo());
    expect(await codigo(api.cerrarTarea({ ...rrhh, ingresoId: i.id, tareaDefId: "cuenta" }))).toBe("tarea_bloqueada");
    expect(await codigo(api.cerrarTarea({ ...rrhh, ingresoId: i.id, tareaDefId: "epp" }))).toBe("validacion");
    expect(await codigo(api.cerrarTarea({ ...rrhh, ingresoId: i.id, tareaDefId: "contrato", fecha: "2026-11-13" }))).toBe("validacion");
    expect(await codigo(api.cerrarTarea({ ...rrhh, ingresoId: i.id, tareaDefId: "contrato", fecha: "2026-11-11" }))).toBe("validacion"); // antes del pre-aviso
    const c = await api.cerrarTarea({ ...rrhh, ingresoId: i.id, tareaDefId: "contrato" });
    expect(c.tareas.contrato).toMatchObject({ cerradaEl: HOY, estado: "ok" });
    expect(c.estado).toBe("contratado");
    expect(etapaRrhh(c)).toBe("contrato");
    expect(await codigo(api.cerrarTarea({ ...rrhh, ingresoId: i.id, tareaDefId: "contrato" }))).toBe("transicion_invalida");
    const t = await api.cerrarTarea({ personaId: "felipe-contreras", ingresoId: i.id, tareaDefId: "cuenta" });
    expect(t.tareas.suite.bloqueadaPor).toEqual([]);
    expect(t.estado).toBe("preparacion");
  });

  it("un curso con sesión futura no se cierra; con sesión de hoy se aprueba en la sesión", async () => {
    const api = crearMockApi();
    const enG16 = (await api.listIngresos({ grupoId: "g11-16" })).find((i) => !i.cancelado)!;
    expect(await codigo(api.cerrarTarea({ ...cap, ingresoId: enG16.id, tareaDefId: "achs" }))).toBe("validacion");
    const hoySes = (await api.listSesiones({ desde: HOY, hasta: HOY, cursoId: "facil" }))[0];
    const pendiente = hoySes.inscritos.find((a) => a.estado === "inscrito")!;
    const i = await api.cerrarTarea({ ...cap, ingresoId: pendiente.ingresoId, tareaDefId: "facil" });
    expect(i.tareas.facil.cerradaEl).toBe(HOY);
    const s = await api.getSesion(hoySes.id);
    expect(s.inscritos.find((a) => a.ingresoId === pendiente.ingresoId)!.estado).toBe("aprobado");
  });
});

describe("cancelarIngreso", () => {
  it("anula tareas, líneas y solicitudes propias, y lo saca de las sesiones", async () => {
    const api = crearMockApi();
    const i = await api.crearIngreso(nuevo());
    expect(await codigo(api.cancelarIngreso(i.id, "  ", rrhh))).toBe("validacion");
    const c = await api.cancelarIngreso(i.id, "Desiste antes de la firma", rrhh);
    expect(c.estado).toBe("cancelado");
    expect(c.motivoCancelacion).toBe("Desiste antes de la firma");
    expect(etapaRrhh(c)).toBe("cancelado");
    expect(Object.values(c.tareas).every((t) => t.estado === "anulada")).toBe(true);
    for (const s of await api.listSolicitudes({ ingresoId: i.id })) {
      expect(s.estado).toBe("anulada");
      expect(s.lineas[0].estado).toBe("anulada");
    }
    expect(await api.listSesiones({ ingresoId: i.id })).toHaveLength(0);
    expect(await codigo(api.cancelarIngreso(i.id, "otra vez", rrhh))).toBe("transicion_invalida");
    expect(await codigo(api.registrarAsistencia({ ...cap, sesionId: "ses-g12-7-achs", ingresoId: i.id, estado: "inscrito" }))).toBe("transicion_invalida");
  });

  it("en una solicitud grupal solo anula su línea; un operativo no se cancela", async () => {
    const api = crearMockApi();
    const grupo = (await api.listSolicitudes({ soloAbiertas: true })).find((s) => s.contadores.lineas > 1 && s.contadores.lineasEntregadas === 0)!;
    const ingresoId = grupo.lineas.find((l) => l.estado !== "anulada")!.ingresoId;
    const operativos = (await api.listIngresos({ estado: "operativo" }));
    expect(await codigo(api.cancelarIngreso(operativos[0].id, "x", rrhh))).toBe("transicion_invalida");
    const ing = await api.getIngreso(ingresoId);
    if (ing.estado === "operativo") return;
    await api.cancelarIngreso(ingresoId, "Desiste", rrhh);
    const d = await api.getSolicitud(grupo.id);
    expect(d.estado).toBe(grupo.estado);
    expect(d.contadores.lineas).toBe(grupo.contadores.lineas - 1);
    expect(d.historial[0].tipo).toBe("linea_anulada");
  });
});

describe("asistencia y reprogramación", () => {
  /** Técnico del grupo g11-9 al que le falta el EPP (CAEM práctico mañana, bloqueado). */
  async function sinEpp(api: ReturnType<typeof crearMockApi>): Promise<Ingreso> {
    return (await api.listIngresos({ grupoId: "g11-9" })).find((i) => i.tareas.caemPr.bloqueadaPor.includes("epp"))!;
  }

  it("aprobar el CAEM práctico sin EPP lanza tarea_bloqueada; con EPP lo cierra en la fecha de la sesión", async () => {
    const api = crearMockApi();
    const i = await sinEpp(api);
    // La sesión del grupo es mañana: aún no se registra resultado.
    expect(await codigo(api.registrarAsistencia({ ...cap, sesionId: "ses-g11-9-caemPr", ingresoId: i.id, estado: "aprobado" }))).toBe("validacion");
    // Se reprograma a hoy (fecha nueva → sesión nueva) y se intenta aprobar.
    const destino = await api.reprogramarCurso({ ...cap, ingresoId: i.id, cursoId: "caemPr", nuevaFecha: HOY, motivo: "Adelanta con otro grupo" });
    expect(destino.fecha).toBe(HOY);
    expect(destino.inscritos.find((a) => a.ingresoId === i.id)!.estado).toBe("inscrito");
    const origen = await api.getSesion("ses-g11-9-caemPr");
    expect(origen.inscritos.find((a) => a.ingresoId === i.id)).toMatchObject({ estado: "reprogramado", reprogramadaA: destino.id });
    const err = await api.registrarAsistencia({ ...cap, sesionId: destino.id, ingresoId: i.id, estado: "aprobado" }).catch((e) => e);
    expect(err.codigo).toBe("tarea_bloqueada");
    expect(err.detalle.bloqueadaPor).toEqual(["epp"]);

    // Logística entrega el EPP (hecho directo en el store para la prueba) y ahora sí se aprueba.
    api.store.ingresosHechos.get(i.id)!.tareas.epp.cerradaEl = HOY;
    const s = await api.registrarAsistencia({ ...cap, sesionId: destino.id, ingresoId: i.id, estado: "aprobado", nota: 6.5 });
    expect(s.inscritos.find((a) => a.ingresoId === i.id)).toMatchObject({ estado: "aprobado", nota: 6.5 });
    const despues = await api.getIngreso(i.id);
    expect(despues.tareas.caemPr.cerradaEl).toBe(HOY);
    expect(despues.estado).toBe("equipamiento");
    expect(despues.tareas.herr.bloqueadaPor).toEqual([]);

    // Deshacer la aprobación reabre el curso mientras nada dependiente esté cerrado.
    await api.registrarAsistencia({ ...cap, sesionId: destino.id, ingresoId: i.id, estado: "asistio" });
    expect((await api.getIngreso(i.id)).tareas.caemPr.cerradaEl).toBeNull();
    await api.registrarAsistencia({ ...cap, sesionId: destino.id, ingresoId: i.id, estado: "aprobado" });
    await api.cerrarTarea({ personaId: "felipe-contreras", ingresoId: i.id, tareaDefId: "cel" });
    expect(await codigo(api.registrarAsistencia({ ...cap, sesionId: destino.id, ingresoId: i.id, estado: "reprobado" }))).toBe("transicion_invalida");
    // Ya aprobado: no se reprograma.
    expect(await codigo(api.reprogramarCurso({ ...cap, ingresoId: i.id, cursoId: "caemPr", nuevaFecha: "2026-11-16", motivo: "x" }))).toBe("transicion_invalida");
  });

  it("validaciones de registrar asistencia", async () => {
    const api = crearMockApi();
    const hoySes = (await api.listSesiones({ desde: HOY, hasta: HOY, cursoId: "facil" }))[0];
    const a = hoySes.inscritos.find((x) => x.estado === "inscrito")!;
    const base = { ...cap, sesionId: hoySes.id, ingresoId: a.ingresoId };
    expect(await codigo(api.registrarAsistencia({ ...base, estado: "aprobado", nota: 8 }))).toBe("validacion");
    expect(await codigo(api.registrarAsistencia({ ...base, estado: "reprogramado" as never }))).toBe("validacion");
    expect(await codigo(api.registrarAsistencia({ ...base, sesionId: "ses-no-existe", estado: "asistio" }))).toBe("no_encontrado");
    expect(await codigo(api.registrarAsistencia({ ...base, ingresoId: "ing-01", estado: "asistio" }))).toBe("validacion"); // no inscrito
    const s = await api.registrarAsistencia({ ...base, estado: "ausente", motivo: "Licencia médica" });
    expect(s.inscritos.find((x) => x.ingresoId === a.ingresoId)).toMatchObject({ estado: "ausente", motivo: "Licencia médica" });
  });

  it("ausente → reprogramar → la inscripción vieja no vuelve a quedar vigente (conflicto) y se puede volver a la original", async () => {
    const api = crearMockApi();
    const hoySes = (await api.listSesiones({ desde: HOY, hasta: HOY, cursoId: "facil" }))[0];
    const ingresoId = hoySes.inscritos.find((x) => x.estado === "inscrito")!.ingresoId;
    await api.registrarAsistencia({ ...cap, sesionId: hoySes.id, ingresoId, estado: "ausente" });
    expect(await codigo(api.reprogramarCurso({ ...cap, ingresoId, cursoId: "facil", nuevaFecha: "2026-11-13", motivo: "" }))).toBe("validacion");
    expect(await codigo(api.reprogramarCurso({ ...cap, ingresoId, cursoId: "facil", nuevaFecha: "2026-11-14", motivo: "x" }))).toBe("validacion"); // sábado
    expect(await codigo(api.reprogramarCurso({ ...cap, ingresoId, cursoId: "facil", sesionDestinoId: "ses-g11-2-facil", motivo: "x" }))).toBe("validacion"); // pasada
    expect(await codigo(api.reprogramarCurso({ ...cap, ingresoId, cursoId: "facil", sesionDestinoId: "ses-g11-16-achs", motivo: "x" }))).toBe("validacion"); // otro curso
    const destino = await api.reprogramarCurso({ ...cap, ingresoId, cursoId: "facil", sesionDestinoId: "ses-g11-16-facil", motivo: "Ausente por licencia" });
    expect(destino.id).toBe("ses-g11-16-facil");
    // La ausencia queda como historial (no se marca reprogramada) y la nueva inscripción es la vigente.
    const vieja = await api.getSesion(hoySes.id);
    expect(vieja.inscritos.find((x) => x.ingresoId === ingresoId)!.estado).toBe("ausente");
    expect(asistenciaVigente(await api.listSesiones(), ingresoId, "facil")!.sesion.id).toBe("ses-g11-16-facil");
    expect(await codigo(api.registrarAsistencia({ ...cap, sesionId: hoySes.id, ingresoId, estado: "asistio" }))).toBe("conflicto");
    // Reprogramar de nuevo a hoy y volver a la sesión del 19 reutiliza la inscripción reprogramada.
    const otra = await api.reprogramarCurso({ ...cap, ingresoId, cursoId: "facil", nuevaFecha: "2026-11-13", motivo: "Adelanta" });
    expect(otra.id).not.toBe("ses-g11-16-facil");
    const vuelta = await api.reprogramarCurso({ ...cap, ingresoId, cursoId: "facil", sesionDestinoId: "ses-g11-16-facil", motivo: "Vuelve" });
    expect(vuelta.inscritos.filter((x) => x.ingresoId === ingresoId)).toEqual([{ ingresoId, estado: "inscrito" }]);
    expect(await codigo(api.reprogramarCurso({ ...cap, ingresoId, cursoId: "facil", sesionDestinoId: "ses-g11-16-facil", motivo: "x" }))).toBe("validacion"); // ya inscrito
  });

  it("reprogramar respeta el cupo", async () => {
    const api = crearMockApi();
    const s = api.store.sesionesHechos.get("ses-g11-23-facil")!;
    s.cupo = s.inscritos.length;
    const i = (await api.listIngresos({ grupoId: "g11-16" })).find((x) => !x.cancelado)!;
    expect(await codigo(api.reprogramarCurso({ ...cap, ingresoId: i.id, cursoId: "facil", sesionDestinoId: s.id, motivo: "x" }))).toBe("conflicto");
  });
});

describe("listSesiones y crearSesion", () => {
  it("filtra por fechas, curso, grupo y técnico, en orden de agenda", async () => {
    const api = crearMockApi();
    const semana = await api.listSesiones({ desde: "2026-11-09", hasta: "2026-11-13" });
    expect(semana.every((s) => s.fecha >= "2026-11-09" && s.fecha <= "2026-11-13")).toBe(true);
    expect(semana.map((s) => s.fecha)).toEqual([...semana.map((s) => s.fecha)].sort());
    expect((await api.listSesiones({ cursoId: "caemPr", grupoId: "g11-16" })).map((s) => s.id)).toEqual(["ses-g11-16-caemPr"]);
    expect(await codigo(api.getSesion("nada"))).toBe("no_encontrado");
  });

  it("crea una sesión con valores por defecto y valida fecha, encargado y técnicos", async () => {
    const api = crearMockApi();
    const base = { ...cap, cursoId: "caemPr" as const, grupoId: "g11-16", fecha: "2026-11-24", encargadoId: "javiera-nunez" };
    expect(await codigo(api.crearSesion({ ...base, fecha: "2026-11-22" }))).toBe("validacion");
    expect(await codigo(api.crearSesion({ ...base, encargadoId: "jorge-munoz" }))).toBe("validacion");
    expect(await codigo(api.crearSesion({ ...base, horaInicio: "18:00", horaFin: "09:00" }))).toBe("validacion");
    const conVigente = (await api.listIngresos({ grupoId: "g11-16" })).find((i) => !i.cancelado)!;
    const err = await api.crearSesion({ ...base, ingresoIds: [conVigente.id] }).catch((e) => e);
    expect(err.codigo).toBe("validacion");
    expect(err.detalle.campos.ingresoIds).toMatch(/vigente/);
    const s = await api.crearSesion(base);
    expect(s).toMatchObject({ id: "ses-g11-16-caemPr-2026-11-24", lugar: "Patio de prácticas · Bodega central", modalidad: "presencial", cupo: 12, inscritos: [] });
    const s2 = await api.crearSesion(base);
    expect(s2.id).toBe("ses-g11-16-caemPr-2026-11-24-2");
  });
});

describe("los números de Jefatura y Logística no se mueven", () => {
  it("las lecturas v2 no alteran ingresos ni solicitudes", async () => {
    const api = crearMockApi();
    const antes = JSON.stringify([await api.listIngresos(), await api.listSolicitudes()]);
    await api.listSesiones();
    await api.getContexto();
    expect(JSON.stringify([await api.listIngresos(), await api.listSolicitudes()])).toBe(antes);
  });
  it("el contexto incluye personas de RRHH y Capacitación", async () => {
    const api = crearMockApi();
    const p = (await api.getContexto()).personas;
    expect(p.filter((x) => x.areaId === "rrhh").map((x) => x.id)).toEqual(["daniela-rojas", "constanza-pino", "gabriel-ortiz"]);
    expect(p.filter((x) => x.areaId === "capacitacion").map((x) => x.id)).toEqual(["marcela-fuentes", "tomas-aguilera", "javiera-nunez"]);
  });
});

describe("correcciones de la revisión (commit 0e3fdde)", () => {
  it("1. fechas inexistentes se rechazan con validacion (no cuelgan la derivación)", async () => {
    const api = crearMockApi();
    const i = await api.crearIngreso(nuevo());
    expect(await codigo(api.cerrarTarea({ ...rrhh, ingresoId: i.id, tareaDefId: "contrato", fecha: "2026-09-31" }))).toBe("validacion");
    // Fecha inexistente que queda entre el pre-aviso y hoy: antes se guardaba y la derivación no terminaba.
    const viejo = (await api.listIngresos()).find(
      (x) => !x.cancelado && x.preAviso < "2026-11-00" && ["acred", "reserva", "cuenta", "entrega", "cel"].some((t) => x.tareas[t as "acred"].estado === "vencida"),
    )!;
    const t = (["acred", "reserva", "cuenta", "entrega", "cel"] as const).find((k) => viejo.tareas[k].estado === "vencida")!;
    expect(await codigo(api.cerrarTarea({ ...rrhh, ingresoId: viejo.id, tareaDefId: t, fecha: "2026-11-00" }))).toBe("validacion");
    expect((await api.getIngreso(viejo.id)).tareas[t].cerradaEl).toBeNull();
    expect(await codigo(api.crearSesion({ ...cap, cursoId: "achs", grupoId: "g11-23", fecha: "2026-11-31", encargadoId: "marcela-fuentes" }))).toBe("validacion");
    expect(await codigo(api.reprogramarCurso({ ...cap, ingresoId: i.id, cursoId: "achs", nuevaFecha: "2026-12-32", motivo: "x" }))).toBe("validacion");
    expect((await api.getIngreso(i.id)).tareas.contrato.cerradaEl).toBeNull();
  });

  it("2. tallas de ficha sin SKU en bodega crean el SKU con stock 0: aparece como faltante y se puede ajustar y reservar", async () => {
    const api = crearMockApi();
    const i = await api.crearIngreso(nuevo({ tecnico: { ...nuevo().tecnico, tallas: { calzado: 35, ropa: "XXL" } } }));
    const c = await api.getCatastro();
    const zap = c.filas.find((f) => f.skuId === "zapatos-seguridad:35")!;
    expect(zap).toMatchObject({ enBodega: 0, faltante: 1, aComprar: 1 });
    expect(c.filas.some((f) => f.skuId === "ropa-trabajo:XXL")).toBe(true);
    await api.ajustarStock("zapatos-seguridad:35", { ...bodega, enBodega: 2 });
    const epp = (await api.listSolicitudes({ ingresoId: i.id, tipo: "epp" }))[0];
    await api.tomarSolicitud(epp.id, bodega);
    const item = epp.lineas[0].items.find((x) => x.skuId === "zapatos-seguridad:35")!;
    const d = await api.actualizarItems(epp.id, { ...bodega, itemIds: [item.id], estado: "reservado" });
    expect(d.lineas[0].items.find((x) => x.id === item.id)!.estado).toBe("reservado");
    // actualizarTecnico también crea el SKU; ajustarStock acepta SKU válidos del catálogo y rechaza los inventados.
    await api.actualizarTecnico(i.id, { ...rrhh, tallas: { calzado: 47, ropa: "XXL" } });
    expect(api.store.stock.has("zapatos-seguridad:47")).toBe(true);
    expect((await api.ajustarStock("chaleco-reflectante:XXL", { ...bodega, enCompra: 3 })).enCompra).toBe(3);
    expect(await codigo(api.ajustarStock("zapatos-seguridad:99", { ...bodega, enBodega: 1 }))).toBe("no_encontrado");
    expect(await codigo(api.ajustarStock("cuenta-suite", { ...bodega, enBodega: 1 }))).toBe("no_encontrado");
  });

  it("3. un ingreso cancelado no ocupa cupo", async () => {
    const api = crearMockApi();
    const a = await api.crearIngreso(nuevo());
    const s = api.store.sesionesHechos.get("ses-g12-7-achs")!;
    s.cupo = 1;
    await api.cancelarIngreso(a.id, "Desiste", rrhh);
    const b = await api.crearIngreso(nuevo({ tecnico: { ...nuevo().tecnico, rut: "12345678-5" }, diaD: "2026-12-04" }));
    const r = await api.reprogramarCurso({ ...cap, ingresoId: b.id, cursoId: "achs", sesionDestinoId: s.id, motivo: "Junta grupos" });
    expect(r.id).toBe(s.id);
    expect(r.inscritos.map((x) => x.ingresoId)).toEqual([b.id]);
  });

  it("4. reprogramar a una sesión donde estaba ausente conserva la ausencia y no la pisa", async () => {
    const api = crearMockApi();
    const hoySes = (await api.listSesiones({ desde: HOY, hasta: HOY, cursoId: "facil" }))[0];
    const ingresoId = hoySes.inscritos.find((x) => x.estado === "inscrito")!.ingresoId;
    await api.registrarAsistencia({ ...cap, sesionId: hoySes.id, ingresoId, estado: "ausente", motivo: "Licencia médica" });
    expect(await codigo(api.reprogramarCurso({ ...cap, ingresoId, cursoId: "facil", sesionDestinoId: hoySes.id, motivo: "x" }))).toBe("validacion");
    const otra = await api.reprogramarCurso({ ...cap, ingresoId, cursoId: "facil", nuevaFecha: HOY, motivo: "Recupera hoy" });
    expect(otra.id).not.toBe(hoySes.id);
    const vieja = await api.getSesion(hoySes.id);
    expect(vieja.inscritos.filter((x) => x.ingresoId === ingresoId)).toEqual([{ ingresoId, estado: "ausente", motivo: "Licencia médica" }]);
    expect(asistenciaVigente(await api.listSesiones(), ingresoId, "facil")!.sesion.id).toBe(otra.id);
  });

  it("5. con el curso ya aprobado no se reactiva ni cambia otra asistencia del curso", async () => {
    const api = crearMockApi();
    // Técnico con ACHS aprobado tras una reprogramación: su registro viejo sigue "reprogramado"; marcamos uno "ausente".
    const s = (await api.listSesiones({ cursoId: "achs" })).find((x) => x.inscritos.some((a) => a.estado === "reprogramado"))!;
    const a = s.inscritos.find((x) => x.estado === "reprogramado")!;
    const h = api.store.sesionesHechos.get(s.id)!.inscritos.find((x) => x.ingresoId === a.ingresoId)!;
    h.estado = "ausente";
    delete h.reprogramadaA;
    expect((await api.getIngreso(a.ingresoId)).tareas.achs.cerradaEl).not.toBeNull();
    for (const estado of ["inscrito", "asistio", "reprobado"] as const) {
      expect(await codigo(api.registrarAsistencia({ ...cap, sesionId: s.id, ingresoId: a.ingresoId, estado })), estado).toBe("transicion_invalida");
    }
  });
});
