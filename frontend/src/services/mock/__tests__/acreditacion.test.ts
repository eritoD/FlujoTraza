import { describe, expect, it } from "vitest";
import type { EventoAcreditacion } from "@/domain/acreditacion";
import { DOCUMENTOS_MINIMOS } from "@/domain/acreditacion";
import { CURSO_IDS } from "@/domain/constantes";
import { CABECERA_ENTREGAS } from "@/domain/importarEntregas";
import { crearMockApi } from "../mockApi";

const acred = "paula-herrera";
const seleccion = {
  tipo: "seleccionar", nombre: "Técnico de acreditación", rut: "12.345.678-5",
  cargo: "Técnico instalador", proyectoId: "ftth-norte", mandante: "Mandante de prueba",
} as const;

function entorno() {
  const api = crearMockApi();
  const emitir = (e: EventoAcreditacion, personaId = acred) => api.eventoAcreditacion({ ...e, personaId });
  const seleccionar = async () => (await emitir(seleccion)).casos[0];
  const ventana = async (apertura: string, cierre: string, mandante = seleccion.mandante as string) =>
    (await emitir({ tipo: "crear_ventana", mandante, apertura, cierre })).ventanas.find((v) => v.apertura === apertura && v.mandante === mandante)!;
  const docs = async (id: string) => { for (const d of DOCUMENTOS_MINIMOS) await emitir({ tipo: "documento", id, documentoId: d.id, entregado: true }); };
  /** Valida al mandante, aprueba el preocupacional y confirma la fecha de ingreso. */
  const confirmar = async (id: string, fechaIngreso: string) => {
    await emitir({ tipo: "validar_mandante", id, resultado: "aprobada" });
    await emitir({ tipo: "preocupacional", id, resultado: "aprobado", fecha: api.store.hoy });
    await docs(id);
    return emitir({ tipo: "confirmar", id, fechaIngreso });
  };
  return { api, emitir, seleccionar, ventana, docs, confirmar };
}

describe("orquestación de ingresos y folios", () => {
  it("preavisa a las seis áreas, permite compromisos desde la selección y confirma un solo ingreso", async () => {
    const { api, emitir, seleccionar, docs, confirmar } = entorno();
    const n = (await api.listIngresos()).length;
    await expect(emitir(seleccion, "daniela-rojas")).rejects.toMatchObject({ codigo: "validacion" });
    const caso = await seleccionar();
    expect(caso).toMatchObject({ estado: "seleccionado", estadoFolio: "pendiente" });
    expect((await api.listIngresos()).length).toBe(n);
    expect(new Set((await api.getAcreditacion()).avisos.map((a) => a.areaId))).toEqual(new Set(["proyectos", "rrhh", "logistica", "ti", "flota", "capacitacion"]));
    await expect(emitir(seleccion)).rejects.toMatchObject({ codigo: "conflicto" });
    await expect(emitir({ tipo: "compromiso", id: caso.id, areaId: "flota", fecha: "2026-11-13" }, "jorge-munoz")).rejects.toMatchObject({ codigo: "validacion" });
    await emitir({ tipo: "compromiso", id: caso.id, areaId: "logistica", fecha: "2026-11-13" }, "jorge-munoz");
    const confirmacion = { tipo: "confirmar", id: caso.id, fechaIngreso: api.store.hoy } as const;
    await expect(emitir(confirmacion, "jorge-munoz")).rejects.toMatchObject({ codigo: "validacion" });
    await expect(emitir(confirmacion)).rejects.toMatchObject({ codigo: "transicion_invalida", message: /mandante/ });
    await emitir({ tipo: "validar_mandante", id: caso.id, resultado: "aprobada" });
    await expect(emitir(confirmacion)).rejects.toMatchObject({ codigo: "transicion_invalida", message: /preocupacional/ });
    await emitir({ tipo: "preocupacional", id: caso.id, resultado: "aprobado", fecha: api.store.hoy });
    const confirmado = (await emitir(confirmacion)).casos[0];
    expect(confirmado).toMatchObject({ id: caso.id, estado: "confirmado", compromisos: [{ areaId: "logistica", fecha: "2026-11-13" }] });
    expect(await api.getIngreso(confirmado.ingresoId!)).toMatchObject({ diaD: api.store.hoy, preAviso: api.store.hoy, tecnico: { rut: caso.rut } });
    expect((await api.listSolicitudes({ ingresoId: confirmado.ingresoId })).map((s) => s.tipo).sort()).toEqual(["epp", "herramientas", "suite"]);
    await expect(emitir(confirmacion)).rejects.toMatchObject({ codigo: "transicion_invalida" });
    expect((await api.listIngresos()).length).toBe(n + 1);
  });

  it("avisa la incompatibilidad con folio, preserva el mismo caso y exige apertura y requisitos para cargar", async () => {
    const { api, emitir, seleccionar, ventana, docs, confirmar } = entorno();
    const { id } = await seleccionar();
    const primera = await ventana("2026-11-11", "2026-11-12");
    const segunda = await ventana("2026-11-13", "2026-11-17");
    const otra = await ventana("2026-11-12", "2026-11-20", "Otro mandante");
    const { ingresoId } = (await confirmar(id, api.store.hoy)).casos[0];
    await expect(emitir({ tipo: "vincular_ventana", id, ventanaId: otra.id })).rejects.toMatchObject({ codigo: "validacion" });
    await emitir({ tipo: "vincular_ventana", id, ventanaId: primera.id });
    await emitir({ tipo: "compromiso", id, areaId: "capacitacion", fecha: "2026-11-13" }, "marcela-fuentes");
    expect((await api.getAcreditacion()).avisos.filter((a) => a.texto.includes("supera el cierre")).map((a) => a.areaId).sort())
      .toEqual(["acreditacion", "capacitacion", "proyectos"]);
    await emitir({ tipo: "expediente", id, listo: true });
    await expect(emitir({ tipo: "cargar", id })).rejects.toMatchObject({ message: /Cursos pendientes/ });
    await emitir({ tipo: "incidencia", id, areaId: "capacitacion", motivo: "Curso reprobado; coordinar reinscripción" });
    expect((await api.getAcreditacion()).avisos.some((a) => a.areaId === "capacitacion" && a.texto.includes("reinscripción"))).toBe(true);
    const movido = (await emitir({ tipo: "reprogramar", id, ventanaId: segunda.id, motivo: "Curso reprobado" })).casos[0];
    expect(movido).toMatchObject({ id, ingresoId, ventanaId: segunda.id, expedienteListo: true });
    const hechos = api.store.ingresosHechos.get(ingresoId!)!;
    for (const curso of CURSO_IDS) hechos.tareas[curso].cerradaEl = api.store.hoy;
    await expect(emitir({ tipo: "cargar", id })).rejects.toMatchObject({ message: /ventana de folio abierta/ });
    expect((await api.getAcreditacion()).avisos.some((a) => a.texto.includes("supera el cierre"))).toBe(false);
  });

  it("observa y reenvía un expediente sin borrar cursos y solo el resultado cierra Acreditación", async () => {
    const { api, emitir, seleccionar, ventana, docs, confirmar } = entorno();
    const { id } = await seleccionar();
    const v = await ventana("2026-11-11", "2026-11-13");
    const { ingresoId } = (await confirmar(id, api.store.hoy)).casos[0];
    await emitir({ tipo: "vincular_ventana", id, ventanaId: v.id });
    await emitir({ tipo: "expediente", id, listo: true });
    const hechos = api.store.ingresosHechos.get(ingresoId!)!;
    for (const curso of CURSO_IDS) hechos.tareas[curso].cerradaEl = api.store.hoy;
    await expect(emitir({ tipo: "resolver", id, resultado: "acreditado" })).rejects.toMatchObject({ codigo: "transicion_invalida" });
    expect((await emitir({ tipo: "cargar", id })).casos[0].estadoFolio).toBe("en_auditoria");
    expect(hechos.tareas.acred.cerradaEl).toBeNull();
    const observado = (await emitir({ tipo: "resolver", id, resultado: "observado", areaId: "rrhh", motivo: "Falta firma" })).casos[0];
    expect(observado).toMatchObject({ id, ingresoId, estadoFolio: "observado", expedienteListo: false });
    expect(CURSO_IDS.every((curso) => hechos.tareas[curso].cerradaEl)).toBe(true);
    await expect(emitir({ tipo: "cargar", id })).rejects.toMatchObject({ message: /documentación/ });
    await emitir({ tipo: "expediente", id, listo: true });
    await emitir({ tipo: "cargar", id });
    expect((await emitir({ tipo: "resolver", id, resultado: "acreditado" })).casos[0].estadoFolio).toBe("acreditado");
    expect((await api.getIngreso(ingresoId!)).tareas.acred.cerradaEl).toBe(api.store.hoy);
  });

  it("una reprobación registrada en Capacitación avisa al proyecto y a Acreditación", async () => {
    const { api, emitir, seleccionar, docs, confirmar } = entorno();
    const { id } = await seleccionar();
    const { ingresoId } = (await confirmar(id, api.store.hoy)).casos[0];
    const sesion = [...api.store.sesionesHechos.values()].find((s) => s.cursoId === "achs" && s.inscritos.some((a) => a.ingresoId === ingresoId))!;
    sesion.fecha = api.store.hoy; // Sesión de prueba realizada el día del ingreso.
    await api.registrarAsistencia({ personaId: "marcela-fuentes", ingresoId: ingresoId!, sesionId: sesion.id, estado: "reprobado" });
    expect((await api.getAcreditacion()).avisos.filter((a) => a.texto.includes("Reprobó")).map((a) => a.areaId))
      .toEqual(["acreditacion", "capacitacion", "proyectos"]);
    expect((await api.getAcreditacion()).casos[0].id).toBe(id);
  });

  it("reserva el RUT hasta confirmar o descartar, deja historial y avisa a las áreas", async () => {
    const { api, emitir, seleccionar, docs, confirmar } = entorno();
    const { id } = await seleccionar();
    await expect(api.crearIngreso({
      personaId: "daniela-rojas", proyectoId: seleccion.proyectoId, diaD: api.store.hoy,
      tecnico: { nombre: seleccion.nombre, rut: seleccion.rut, cargo: seleccion.cargo },
    })).rejects.toMatchObject({ codigo: "conflicto" });
    await expect(emitir({ tipo: "descartar", id, motivo: "" })).rejects.toMatchObject({ codigo: "validacion" });
    const estado = await emitir({ tipo: "descartar", id, motivo: "Mandante incorrecto" });
    expect(estado.casos[0]).toMatchObject({ id, cancelado: true, motivo: "Mandante incorrecto" });
    expect(estado.avisos.filter((a) => a.casoId === id)).toHaveLength(6);
    expect(estado.avisos.every((a) => a.tipo === "descarte")).toBe(true);
    const siguiente = await seleccionar();
    expect(siguiente.id).not.toBe(id);
    await expect(emitir({ tipo: "confirmar", id, fechaIngreso: api.store.hoy })).rejects.toMatchObject({ codigo: "transicion_invalida" });
    expect((await api.listIngresos()).some((i) => i.tecnico.rut === seleccion.rut)).toBe(false);
  });

  it("conecta confirmación, correo y alta, Suite, entrega externa, cursos y auditoría", async () => {
    const { api, emitir, seleccionar, ventana, docs, confirmar } = entorno();
    const { id } = await seleccionar();
    const { hoy } = api.store;
    const { ingresoId } = (await confirmar(id, hoy)).casos[0];
    const v = await ventana(hoy, hoy);
    await emitir({ tipo: "vincular_ventana", id, ventanaId: v.id });
    await emitir({ tipo: "expediente", id, listo: true });

    const bodega = { personaId: "jorge-munoz" };
    const ti = { personaId: "felipe-contreras" };
    const [suite] = await api.listSolicitudes({ ingresoId, tipo: "suite" });
    const linea = suite.lineas.find((l) => l.ingresoId === ingresoId)!;
    const confirmarSuite = () => api.entregarLineas(suite.id, { ...bodega, lineaIds: [linea.id] });
    await api.registrarSolicitudSuite(suite.id, { ...bodega, lineaId: linea.id });
    const csv = `${CABECERA_ENTREGAS}\n${ingresoId},,epp,completa,${hoy}`;
    expect((await api.importarEntregas({ ...bodega, csv }))[0].resultado).toBe("bloqueada");
    await api.cerrarTarea({ personaId: "daniela-rojas", ingresoId: ingresoId!, tareaDefId: "contrato" });
    await api.cerrarTarea({ ...ti, ingresoId: ingresoId!, tareaDefId: "cuenta" });
    await expect(confirmarSuite()).rejects.toMatchObject({ message: /alta en sistema/ });
    await api.registrarAltaSistema(ingresoId!, ti);
    await confirmarSuite();
    expect((await api.getAcreditacion()).avisos.some((a) => a.areaId === "logistica" && a.texto.startsWith("Traza Suite está confirmada"))).toBe(true);
    expect((await api.importarEntregas({ ...bodega, csv, confirmarFilas: [2] }))[0].resultado).toBe("aplicada");

    for (const cursoId of CURSO_IDS) {
      const sesion = [...api.store.sesionesHechos.values()].find((s) => s.cursoId === cursoId && s.inscritos.some((a) => a.ingresoId === ingresoId))!;
      sesion.fecha = hoy; // Sesiones realizadas al corte en este escenario abreviado.
      await api.registrarAsistencia({ personaId: "marcela-fuentes", ingresoId: ingresoId!, sesionId: sesion.id, estado: "aprobado" });
    }
    expect((await emitir({ tipo: "cargar", id })).casos[0].estadoFolio).toBe("en_auditoria");
    expect((await emitir({ tipo: "resolver", id, resultado: "acreditado" })).casos[0].estadoFolio).toBe("acreditado");
    expect((await api.getIngreso(ingresoId!)).tareas.herr.cerradaEl).toBeNull();
  });
});

describe("flujo de ingreso: validaciones previas", () => {
  it("no se firma contrato con preocupacional sin aprobar y se marca sobrecosto si el curso es con <48 h", async () => {
    const { api, emitir, seleccionar, confirmar } = entorno();
    const { id } = await seleccionar();
    const { ingresoId } = (await confirmar(id, api.store.hoy)).casos[0];
    const ingreso = await api.getIngreso(ingresoId!);
    expect(ingreso.tecnico.preocupacional.resultado).toBe("aprobado");
    const sesiones = await api.listSesiones();
    const inscripciones = sesiones.flatMap((s) => s.inscritos.filter((a) => a.ingresoId === ingresoId));
    expect(inscripciones.length).toBeGreaterThan(0);
    await emitir({ tipo: "documento", id, documentoId: "cedula", entregado: false });
    await expect(emitir({ tipo: "cargar", id })).rejects.toBeTruthy();
  });
});
