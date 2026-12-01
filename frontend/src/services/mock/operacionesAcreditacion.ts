import {
  cursosPendientesAcreditacion, documentosPendientes, DOCUMENTOS_MINIMOS, type AvisoAcreditacion, type CasoAcreditacion,
  type DatosAcreditacion, type VentanaFolio,
} from "@/domain/acreditacion";
import { historialCurso } from "@/domain/capacitacion";
import { AREAS, CURSO_IDS, TAREA_POR_ID } from "@/domain/constantes";
import { diasHabiles, esFechaValida, maxFecha } from "@/domain/fechas";
import { normalizarRut, validarFicha } from "@/domain/rrhh";
import type { AreaId, Ingreso } from "@/domain/types";
import { ApiError, type Actor, type IngresosApi, type NuevoIngresoInput } from "../api";
import type { ApoyoMock } from "./operacionesV2";
import { sembrarAcreditacion } from "./semillaAcreditacion";

type Operaciones = Pick<IngresosApi, "getAcreditacion" | "eventoAcreditacion">;
const DESTINOS = AREAS.filter((a) => a.id !== "acreditacion").map((a) => a.id);
const claveMandante = (s: string) => s.trim().toLocaleLowerCase("es");

export function crearOperacionesAcreditacion(
  { store, op, validarActor, demoAcreditacion }: ApoyoMock,
  crearIngreso: (input: NuevoIngresoInput & Actor) => Ingreso,
): Operaciones & { tieneSeleccionVigente(rut: string): boolean } {
  const casos: CasoAcreditacion[] = [];
  const ventanas: VentanaFolio[] = [];
  const avisos: AvisoAcreditacion[] = [];
  if (demoAcreditacion) {
    const semilla = sembrarAcreditacion(store.hoy, [...store.ingresosPorId().values()]);
    casos.push(...semilla.casos);
    ventanas.push(...semilla.ventanas);
  }

  const invalido = (mensaje: string): never => { throw new ApiError("validacion", mensaje); };
  const transicion = (mensaje: string): never => { throw new ApiError("transicion_invalida", mensaje); };
  const cancelado = (c: CasoAcreditacion) => Boolean(c.cancelado || (c.ingresoId && store.ingresosHechos.get(c.ingresoId)?.cancelado));
  const ventanaDe = (id?: string) => ventanas.find((v) => v.id === id);
  const informar = (c: CasoAcreditacion, areas: readonly AreaId[], texto: string, tipo?: AvisoAcreditacion["tipo"]) => {
    for (const areaId of new Set(areas)) avisos.unshift({ id: `ac-av-${avisos.length + 1}`, casoId: c.id, areaId, texto, tipo });
  };
  /** Lista para trabajar = cursos aprobados y documentos mínimos completos; fecha = la última de esas condiciones. */
  function listoEl(c: CasoAcreditacion) {
    const ingreso = c.ingresoId ? store.ingresosPorId().get(c.ingresoId) : undefined;
    if (!ingreso || cursosPendientesAcreditacion(ingreso).length || documentosPendientes(c.documentosEntregados).length) return null;
    return maxFecha(c.docsCompletosEl, ...CURSO_IDS.map((id) => ingreso.tareas[id].cerradaEl));
  }
  function datos(): DatosAcreditacion {
    const riesgo: AvisoAcreditacion[] = [];
    const ingresos = store.ingresosPorId();
    const sesiones = store.sesiones();
    for (const c of casos) {
      const v = ventanaDe(c.ventanaId);
      if (cancelado(c)) continue;
      const ingreso = c.ingresoId ? ingresos.get(c.ingresoId) : undefined;
      if (ingreso?.tareas.suite.cerradaEl && (!ingreso.tareas.epp.cerradaEl || !ingreso.tareas.herr.cerradaEl)) {
        riesgo.push({ id: `${c.id}:suite-confirmada`, casoId: c.id, areaId: "logistica", texto: "Traza Suite está confirmada. Revisa qué materiales ya se pueden asignar o entregar." });
      }
      if (c.estadoFolio === "acreditado" || c.estadoFolio === "en_auditoria") continue;
      if (ingreso) for (const curso of cursosPendientesAcreditacion(ingreso)) {
        const actual = historialCurso(sesiones, ingreso.id, curso).at(-1);
        if (actual?.asistencia.estado !== "reprobado") continue;
        const texto = `Reprobó ${TAREA_POR_ID[curso].nombre}. Capacitación debe coordinar la reinscripción y Acreditación revisar la ventana.`;
        for (const areaId of ["acreditacion", "capacitacion", "proyectos"] as const) {
          riesgo.push({ id: `${c.id}:reprobado:${actual.sesion.id}:${areaId}`, casoId: c.id, areaId, texto });
        }
      }
      if (!v) continue;
      if (v.cierre < store.hoy) {
        riesgo.push({ id: `${c.id}:${v.id}:cerrada`, casoId: c.id, areaId: "acreditacion", texto: "El folio cerró sin una carga vigente. Revisa la próxima ventana." });
        continue;
      }
      for (const p of c.compromisos) {
        if (p.fecha <= v.cierre || (p.areaId !== "rrhh" && p.areaId !== "capacitacion")) continue;
        const texto = `El compromiso de ${p.areaId === "rrhh" ? "RRHH" : "Capacitación"} (${p.fecha}) supera el cierre del folio (${v.cierre}).`;
        for (const areaId of [p.areaId, "acreditacion", "proyectos"] as const) {
          riesgo.push({ id: `${c.id}:${v.id}:${p.areaId}:${areaId}`, casoId: c.id, areaId, texto });
        }
      }
      if (diasHabiles(store.hoy, v.cierre, store.contexto.feriados) <= 2) {
        const pendiente = (area: AreaId, texto: string) => {
          for (const areaId of new Set<AreaId>([area, "acreditacion", "proyectos"])) {
            riesgo.push({ id: `${c.id}:${v.id}:por-cerrar:${area}:${areaId}`, casoId: c.id, areaId, texto: `El folio cierra el ${v.cierre}. ${texto}` });
          }
        };
        if (!c.ingresoId) pendiente("acreditacion", "Falta confirmar el ingreso.");
        else if (cursosPendientesAcreditacion(ingreso).length) pendiente("capacitacion", "Falta confirmar cursos requeridos.");
        if (!c.expedienteListo) pendiente("acreditacion", "Falta confirmar la documentación.");
      }
    }
    return {
      casos: casos.map((c) => ({ ...c, cancelado: cancelado(c), listoEl: listoEl(c) ?? undefined })),
      ventanas: ventanas.slice().sort((a, b) => a.apertura.localeCompare(b.apertura)),
      avisos: [...riesgo, ...avisos].filter((a) => a.tipo === "descarte" || !casos.some((c) => c.id === a.casoId && cancelado(c))),
    };
  }

  return {
    tieneSeleccionVigente: (rut) => casos.some((c) => c.rut === rut && c.estado === "seleccionado" && !cancelado(c)),
    getAcreditacion: () => op(datos),
    eventoAcreditacion: (input) => op(() => {
      validarActor(input);
      const actor = store.contexto.personas.find((p) => p.id === input.personaId)!;
      const enNombreDeArea = input.tipo === "compromiso" && actor.areaId === input.areaId;
      if (actor.areaId !== "acreditacion" && !enNombreDeArea) invalido("Esta acción corresponde a Acreditación o al área responsable de su compromiso.");
      const hoy = store.hoy;

      if (input.tipo === "crear_ventana") {
        const mandante = input.mandante.trim();
        if (!mandante || !esFechaValida(input.apertura) || !esFechaValida(input.cierre) || input.cierre < input.apertura) {
          invalido("Indica el mandante y una fecha de apertura no posterior al cierre.");
        }
        if (ventanas.some((v) => claveMandante(v.mandante) === claveMandante(mandante) && v.apertura === input.apertura && v.cierre === input.cierre)) {
          throw new ApiError("conflicto", "Esa ventana de folio ya existe.");
        }
        ventanas.push({ id: `folio-${ventanas.length + 1}`, mandante, apertura: input.apertura, cierre: input.cierre });
        return datos();
      }

      if (input.tipo === "seleccionar") {
        const mandante = input.mandante.trim();
        const ficha = validarFicha(input, { hoy });
        if (Object.keys(ficha).length) invalido(Object.values(ficha).join(" "));
        if (!mandante || !store.contexto.proyectos.some((p) => p.id === input.proyectoId)) invalido("Selecciona el proyecto e indica el mandante o la plataforma.");
        if (input.fechaTentativa && (!esFechaValida(input.fechaTentativa) || input.fechaTentativa < hoy)) invalido("La fecha tentativa no puede estar en el pasado.");
        const rut = normalizarRut(input.rut)!;
        if (casos.some((c) => c.rut === rut && !cancelado(c)) || store.ingresos().some((i) => !i.cancelado && normalizarRut(i.tecnico.rut) === rut)) {
          throw new ApiError("conflicto", "Ya hay un caso o ingreso vigente para ese RUT.");
        }
        const c: CasoAcreditacion = {
          id: `ac-${casos.length + 1}`, nombre: input.nombre.trim(), rut, cargo: input.cargo,
          mandante, proyectoId: input.proyectoId, fechaTentativa: input.fechaTentativa || undefined,
          estado: "seleccionado", estadoFolio: "pendiente", compromisos: [],
          validacionMandante: { resultado: "pendiente" }, documentosEntregados: [],
          preocupacional: { fecha: hoy, resultado: "pendiente" }, fechasMandante: {},
          historial: [{ fecha: hoy, texto: `${actor.nombre} seleccionó a la persona y emitió el preaviso.` }],
        };
        casos.unshift(c);
        informar(c, DESTINOS, "Persona seleccionada. Ya puedes iniciar la gestión de tu área; la fecha de ingreso aún no está confirmada.");
        return datos();
      }

      const c = casos.find((x) => x.id === input.id);
      if (!c) throw new ApiError("no_encontrado", "No existe el caso de Acreditación.");
      if (cancelado(c)) transicion("El ingreso está cancelado y no admite cambios.");
      if (c.estadoFolio === "acreditado" && input.tipo !== "compromiso") transicion("El caso ya está acreditado.");
      const registrar = (texto: string) => c.historial.unshift({ fecha: hoy, texto: `${actor.nombre}: ${texto}` });
      const ventanaValida = (id: string) => {
        const v = ventanaDe(id);
        if (!v || claveMandante(v.mandante) !== claveMandante(c.mandante)) return invalido("La ventana debe pertenecer al mismo mandante o plataforma.");
        if (v.cierre < hoy) return invalido("La ventana ya cerró.");
        return v;
      };
      const editable = () => {
        if (c.estadoFolio === "en_auditoria") transicion("El expediente está en auditoría. Registra primero el resultado.");
      };

      switch (input.tipo) {
        case "validar_mandante":
          if (c.estado !== "seleccionado") transicion("El ingreso ya está confirmado.");
          c.validacionMandante = { resultado: input.resultado, fecha: hoy, nota: input.nota?.trim() || undefined };
          registrar(`Registró la validación del mandante: ${input.resultado}.`);
          break;
        case "documento": {
          if (!DOCUMENTOS_MINIMOS.some((d) => d.id === input.documentoId)) invalido("Documento no válido.");
          const sin = c.documentosEntregados.filter((d) => d !== input.documentoId);
          c.documentosEntregados = input.entregado ? [...sin, input.documentoId] : sin;
          if (documentosPendientes(c.documentosEntregados).length) delete c.docsCompletosEl;
          else c.docsCompletosEl ??= hoy;
          c.expedienteListo = !documentosPendientes(c.documentosEntregados).length;
          registrar(`${input.entregado ? "Recibió" : "Marcó pendiente"} ${DOCUMENTOS_MINIMOS.find((d) => d.id === input.documentoId)!.nombre}.`);
          break;
        }
        case "preocupacional":
          if (c.estado !== "seleccionado") transicion("El ingreso ya está confirmado.");
          if (!esFechaValida(input.fecha) || input.fecha > hoy) invalido("La fecha del examen no puede ser futura.");
          c.preocupacional = { fecha: input.fecha, resultado: input.resultado };
          registrar(`Registró el preocupacional: ${input.resultado}.`);
          break;
        case "fechas_mandante":
          if (!esFechaValida(input.respuestaEsperadaEl) || input.respuestaEsperadaEl < hoy) invalido("Indica una fecha de respuesta vigente.");
          c.fechasMandante.respuestaEsperadaEl = input.respuestaEsperadaEl;
          registrar(`Registró fecha de respuesta esperada: ${input.respuestaEsperadaEl}.`);
          break;
        case "confirmar": {
          if (c.estado !== "seleccionado") transicion("Ya se confirmó el ingreso de este caso.");
          if (c.validacionMandante.resultado !== "aprobada") transicion("El mandante debe aprobar a la persona antes de fijar la fecha de ingreso.");
          if (c.preocupacional.resultado !== "aprobado") transicion("El preocupacional debe estar aprobado antes de fijar la fecha de ingreso.");
          if (store.ingresos().some((i) => !i.cancelado && normalizarRut(i.tecnico.rut) === c.rut)) {
            throw new ApiError("conflicto", "Ya existe un ingreso vigente para ese RUT. No crees un segundo ingreso.");
          }
          const ingreso = crearIngreso({
            tecnico: { nombre: c.nombre, rut: c.rut, cargo: c.cargo, preocupacional: { ...c.preocupacional } },
            proyectoId: c.proyectoId, diaD: input.fechaIngreso,
            preAviso: c.historial.at(-1)?.fecha ?? hoy, personaId: input.personaId,
          });
          c.estado = "confirmado";
          c.fechaIngreso = ingreso.diaD;
          c.ingresoId = ingreso.id;
          registrar(`Confirmó el ingreso para ${ingreso.diaD}.`);
          informar(c, DESTINOS, `Ingreso confirmado para ${ingreso.diaD}. Revisa o actualiza tu compromiso.`);
          break;
        }
        case "descartar": {
          if (c.estado !== "seleccionado" || c.ingresoId) transicion("Solo se puede descartar una selección sin ingreso confirmado.");
          const motivo = input.motivo.trim();
          if (!motivo) invalido("Indica el motivo del descarte.");
          c.cancelado = true;
          c.motivo = motivo;
          registrar(`Descartó la selección: ${motivo}`);
          informar(c, DESTINOS, "Selección descartada. Detén la gestión: no hay un ingreso para este caso.", "descarte");
          break;
        }
        case "compromiso":
          if (!DESTINOS.includes(input.areaId) || !esFechaValida(input.fecha) || input.fecha < hoy) invalido("Selecciona un área y una fecha de compromiso vigente.");
          if (c.compromisos.some((p) => p.areaId === input.areaId && p.fecha === input.fecha)) break;
          c.compromisos = c.compromisos.filter((p) => p.areaId !== input.areaId).concat({ areaId: input.areaId, fecha: input.fecha });
          registrar(`Registró compromiso de ${AREAS.find((a) => a.id === input.areaId)?.nombre}: ${input.fecha}.`);
          break;
        case "vincular_ventana":
        case "reprogramar": {
          editable();
          const v = ventanaValida(input.ventanaId);
          if (input.tipo === "vincular_ventana" && c.ventanaId && c.ventanaId !== v.id) transicion("Usa Reprogramar e indica el motivo para cambiar de ventana.");
          if (input.tipo === "reprogramar") {
            const motivo = input.motivo.trim();
            if (!motivo || v.id === c.ventanaId) invalido("Elige otra ventana e indica por qué se cambia.");
            c.motivo = motivo;
            registrar(`Movió la carga al folio ${v.apertura}–${v.cierre}: ${motivo}`);
            informar(c, ["proyectos", "rrhh", "capacitacion"], `Cambió la ventana de carga: ${v.apertura}–${v.cierre}. ${motivo}`);
          } else if (c.ventanaId !== v.id) registrar(`Vinculó ventana de folio ${v.apertura}–${v.cierre}.`);
          c.ventanaId = v.id;
          break;
        }
        case "expediente":
          editable();
          if (c.expedienteListo !== input.listo) registrar(input.listo ? "Confirmó que la documentación está lista." : "Marcó documentación pendiente.");
          c.expedienteListo = input.listo;
          if (input.listo) { c.documentosEntregados = DOCUMENTOS_MINIMOS.map((d) => d.id); c.docsCompletosEl ??= hoy; }
          break;
        case "incidencia": {
          editable();
          const motivo = input.motivo.trim();
          if (!motivo || !AREAS.some((a) => a.id === input.areaId)) invalido("Indica el área y la incidencia que se debe resolver.");
          registrar(`Registró incidencia: ${motivo}`);
          informar(c, [input.areaId, "acreditacion", "proyectos"], `Acción requerida: ${motivo}`);
          break;
        }
        case "cargar": {
          editable();
          const ingreso = c.ingresoId ? store.ingresosPorId().get(c.ingresoId) : undefined;
          if (!ingreso || !c.expedienteListo) transicion("Confirma el ingreso y la documentación antes de cargar.");
          const cursos = cursosPendientesAcreditacion(ingreso);
          if (cursos.length) transicion(`Cursos pendientes: ${cursos.map((id) => TAREA_POR_ID[id].nombre).join(", ")}.`);
          const v = ventanaDe(c.ventanaId);
          if (!v || hoy < v.apertura || hoy > v.cierre) transicion("La carga requiere una ventana de folio abierta.");
          if (documentosPendientes(c.documentosEntregados).length) transicion("Faltan documentos mínimos por recibir.");
          c.estadoFolio = "en_auditoria";
          c.fechasMandante.enviadoEl = hoy;
          delete c.motivo;
          registrar("Registró el envío del expediente a auditoría.");
          break;
        }
        case "resolver": {
          if (c.estadoFolio !== "en_auditoria") transicion("Solo se puede resolver un expediente en auditoría.");
          if (input.resultado === "observado") {
            const motivo = input.motivo?.trim();
            if (!motivo || (input.areaId && !AREAS.some((a) => a.id === input.areaId))) return invalido("Indica el motivo de la observación y un área válida.");
            c.estadoFolio = "observado";
            c.fechasMandante.respuestaEl = hoy;
            c.motivo = motivo;
            // Acreditación debe revisar nuevamente el expediente; los cursos ya aprobados se conservan.
            c.expedienteListo = false;
            registrar(`Auditoría observada: ${motivo}`);
            informar(c, ["acreditacion", "proyectos", ...(input.areaId ? [input.areaId] : [])], `Auditoría observada. Se requiere corregir y volver a enviar: ${motivo}`);
          } else {
            if (cursosPendientesAcreditacion(store.ingresosPorId().get(c.ingresoId!)).length) {
              transicion("Cambió el estado de los cursos durante la auditoría. Registra la observación y corrige el expediente.");
            }
            c.estadoFolio = "acreditado";
            c.fechasMandante.respuestaEl = hoy;
            const ingreso = store.ingresosHechos.get(c.ingresoId!)!;
            ingreso.tareas.acred.cerradaEl = hoy;
            registrar("Confirmó la acreditación del mandante.");
            informar(c, DESTINOS, "Acreditación confirmada. Revisa las condiciones restantes para la salida a terreno.");
          }
          break;
        }
      }
      return datos();
    }),
  };
}
