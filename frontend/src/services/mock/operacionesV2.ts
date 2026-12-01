/**
 * v2 (PLAN-V2.md, paquete B): operaciones de RRHH y Capacitación del mock.
 * Mismas convenciones que mockApi.ts: validan, mutan solo hechos del store y devuelven derivados frescos.
 */
import { asistenciaVigente, compararSesiones, esCursoId, esVigente } from "@/domain/capacitacion";
import {
  CURSO_POR_ID,
  TAREAS,
  TAREA_POR_ID,
  TIPOS_SOLICITUD,
  TIPO_SOLICITUD,
} from "@/domain/constantes";
import { esFechaValida, esHabil, fmt, sumarHabiles } from "@/domain/fechas";
import { completarTecnico, derivarIngreso, type IngresoHechos, type TareaHechos, type TecnicoHechos } from "@/domain/reglasIngreso";
import { normalizarRut, validarFicha, validarNuevoIngreso, type ErroresCampos } from "@/domain/rrhh";
import {
  estaAbierta,
  resolverDotacion,
  skuDe,
  tallaPara,
  type LineaHechos,
  type SolicitudHechos,
} from "@/domain/solicitudes";
import type {
  AsistenciaCurso,
  CursoId,
  DatosFicha,
  EstadoSolicitud,
  EventoSolicitud,
  Grupo,
  ISODate,
  Ingreso,
  IngresoId,
  ItemSolicitud,
  SesionCurso,
  TareaDefId,
  TipoSolicitud,
} from "@/domain/types";
import { ApiError, type Actor, type CambiosFicha, type IngresosApi, type NuevoIngresoInput } from "../api";
import { cursoConSobrecosto } from "@/domain/acreditacion";
import { crearOperacionesAcreditacion } from "./operacionesAcreditacion";
import { idSesion, sesionPorDefecto } from "./generarCapacitacion";
import { nombrePersona, type EventoNuevo } from "./generarLogistica";
import { CATALOGO, DOTACIONES, ENCARGADOS_MOCK, responsableDe } from "./maestros";
import type { MockStore } from "./store";

/** Lo que mockApi.ts comparte con estas operaciones. */
export interface ApoyoMock {
  store: MockStore;
  op<T>(fn: () => T): Promise<T>;
  validarActor(input: Actor | undefined): void;
  evento(e: Omit<EventoNuevo, "fecha">): EventoSolicitud;
  /** Siembra casos de Acreditación de demostración (solo la app, nunca las pruebas). */
  demoAcreditacion?: boolean;
}

export type OperacionesV2 = Pick<
  IngresosApi,
  | "crearIngreso"
  | "getAcreditacion"
  | "eventoAcreditacion"
  | "actualizarTecnico"
  | "cerrarTarea"
  | "cancelarIngreso"
  | "listSesiones"
  | "getSesion"
  | "registrarAsistencia"
  | "reprogramarCurso"
  | "crearSesion"
>;

const ES_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

function errorCampos(campos: ErroresCampos, mensaje = "Revisa los datos marcados."): ApiError {
  return new ApiError("validacion", mensaje, { campos });
}

export function crearOperacionesV2({ store, op, validarActor, evento, demoAcreditacion }: ApoyoMock): OperacionesV2 {
  const hoy = store.hoy;
  const feriados = store.contexto.feriados;

  /* ---------- Ayudas ---------- */

  function ingresoHechos(id: IngresoId): IngresoHechos {
    const h = store.ingresosHechos.get(id);
    if (!h) throw new ApiError("no_encontrado", `No existe el ingreso ${id}.`);
    return h;
  }

  function derivado(h: IngresoHechos): Ingreso {
    return derivarIngreso(h, hoy, feriados);
  }

  function exigirVigente(h: IngresoHechos): void {
    if (h.cancelado) throw new ApiError("transicion_invalida", `El ingreso de ${h.tecnico.nombre} está cancelado.`);
  }

  /** RUT normalizado → ingreso vigente que lo usa. */
  function rutsVigentes(): Map<string, IngresoId> {
    const m = new Map<string, IngresoId>();
    for (const h of store.ingresosHechos.values()) {
      const rut = h.tecnico.rut ? normalizarRut(h.tecnico.rut) : null;
      if (!h.cancelado && rut) m.set(rut, h.id);
    }
    return m;
  }

  function cambiarEstadoSolicitud(s: SolicitudHechos, nuevo: EstadoSolicitud, autorId: string | null, texto: string): void {
    const anterior = s.estado;
    if (anterior === nuevo) return;
    s.estado = nuevo;
    evento({ solicitudId: s.id, tipo: "estado_cambiado", autorId, texto, estadoAnterior: anterior, estadoNuevo: nuevo });
  }

  /** Ítems que corresponden al técnico; conserva el estado e id de los que no cambian de SKU. */
  function itemsPara(h: IngresoHechos, tipo: TipoSolicitud, lineaId: string, previos: ItemSolicitud[] = []): ItemSolicitud[] {
    const usados = new Set<string>();
    let siguiente = previos.reduce((m, i) => Math.max(m, Number(i.id.split("-").pop()) || 0), 0);
    return resolverDotacion(DOTACIONES, tipo, h.tecnico.cargo, h.proyectoId).map((d) => {
      const item = CATALOGO.find((x) => x.id === d.itemId)!;
      const talla = tallaPara(item, h.tecnico.tallas);
      const skuId = skuDe(item.id, talla);
      const previo = previos.find((p) => p.skuId === skuId && p.cantidad === d.cantidad && !usados.has(p.id));
      if (previo) {
        usados.add(previo.id);
        return { ...previo };
      }
      siguiente++;
      return {
        id: `${lineaId}-${siguiente}`,
        itemId: item.id,
        skuId,
        talla,
        cantidad: d.cantidad,
        estado: "pendiente",
      };
    });
  }

  /** Línea de Logística para un ingreso nuevo: se suma a la solicitud abierta del grupo y proyecto, o crea una. */
  function agregarLinea(h: IngresoHechos, tipo: TipoSolicitud): void {
    const tareaDefId = TIPO_SOLICITUD[tipo].tareaDefId;
    let s = [...store.solicitudesHechos.values()].find(
      (x) => x.grupoId === h.grupoId && x.proyectoId === h.proyectoId && x.tipo === tipo && estaAbierta(x.estado),
    );
    const nueva = !s;
    if (!s) {
      const folio = `SOL-${String(store.solicitudesHechos.size + 1).padStart(4, "0")}`;
      const proyecto = store.contexto.proyectos.find((p) => p.id === h.proyectoId)!;
      s = {
        id: folio,
        folio,
        tipo,
        tareaDefId,
        proyectoId: h.proyectoId,
        grupoId: h.grupoId,
        diaD: h.diaD,
        solicitanteId: proyecto.jefaturaId,
        // Entra a la bandeja el día en que RRHH registra la orden.
        creadaEl: hoy,
        estado: "nueva",
        responsableId: null,
        tomadaEl: null,
        cerradaEl: null,
        lineas: [],
      };
      store.solicitudesHechos.set(folio, s);
      evento({ solicitudId: folio, tipo: "creada", autorId: null, texto: "Solicitud creada al recibir el pre-aviso", estadoNuevo: "nueva" });
    }
    const lineaId = `${s.id}-L${s.lineas.length + 1}`;
    const linea: LineaHechos = {
      id: lineaId,
      solicitudId: s.id,
      ingresoId: h.id,
      tecnico: completarTecnico(h.tecnico, h.preAviso),
      tareaDefId,
      items: itemsPara(h, tipo, lineaId),
      entregadaEl: null,
      entregadaPorId: null,
    };
    s.lineas.push(linea);
    h.tareas[tareaDefId].solicitudId = s.id;
    h.tareas[tareaDefId].lineaId = lineaId;
    if (!nueva) {
      evento({ solicitudId: s.id, tipo: "linea_agregada", autorId: null, lineaId, texto: `Se agregó a ${h.tecnico.nombre} (nuevo ingreso)` });
      if (s.estado === "lista" && linea.items.some((i) => i.estado !== "reservado")) {
        cambiarEstadoSolicitud(s, "en_preparacion", null, `La solicitud volvió a preparación: se agregó a ${h.tecnico.nombre}`);
      }
    }
  }

  /** Recalcula los ítems de las líneas no entregadas del técnico (tras cambiar tallas o cargo). */
  function recalcularLineas(h: IngresoHechos, autorId: string): void {
    const quien = nombrePersona(autorId);
    for (const s of store.solicitudesHechos.values()) {
      for (const l of s.lineas) {
        if (l.ingresoId !== h.id) continue;
        l.tecnico = completarTecnico(h.tecnico, h.preAviso);
        if (l.entregadaEl || !estaAbierta(s.estado)) continue;
        const antes = JSON.stringify(l.items.map((i) => [i.skuId, i.cantidad]));
        const items = itemsPara(h, s.tipo, l.id, l.items);
        if (JSON.stringify(items.map((i) => [i.skuId, i.cantidad])) === antes) continue;
        l.items = items;
        evento({
          solicitudId: s.id, tipo: "linea_actualizada", autorId, lineaId: l.id,
          texto: `${quien} actualizó la ficha de ${h.tecnico.nombre}: se recalcularon sus ítems`,
        });
        if (s.estado === "lista" && items.some((i) => i.estado !== "reservado")) {
          cambiarEstadoSolicitud(s, "en_preparacion", null, "La solicitud volvió a preparación: cambiaron tallas o cargo");
        }
      }
    }
  }

  /** Grupo del Día D: el existente o uno nuevo ("Ingreso 7 dic"). */
  function grupoDe(diaD: ISODate): Grupo {
    const grupos = store.contexto.grupos;
    const existente = grupos.find((g) => g.diaD === diaD);
    if (existente) return existente;
    const [y, m, d] = diaD.split("-").map(Number);
    let id = `g${m}-${d}`;
    if (grupos.some((g) => g.id === id)) id = `g${y}-${m}-${d}`;
    const g: Grupo = { id, nombre: `Ingreso ${fmt(diaD)}`, diaD };
    grupos.push(g);
    grupos.sort((a, b) => a.diaD.localeCompare(b.diaD));
    return g;
  }

  /** Técnicos que ocupan cupo: todo salvo "reprogramado" y salvo ingresos cancelados (no aparecen en las lecturas). */
  function ocupados(s: SesionCurso): number {
    return s.inscritos.filter((a) => a.estado !== "reprogramado" && !store.ingresosHechos.get(a.ingresoId)?.cancelado).length;
  }

  /** Inscribe a un ingreso nuevo en la sesión de cada curso de su grupo (la crea si no existe o está llena). */
  function inscribirEnCursos(h: IngresoHechos): void {
    const delGrupo = [...store.sesionesHechos.values()].filter((s) => s.grupoId === h.grupoId);
    const encargadoId = delGrupo[0]?.encargadoId ?? ENCARGADOS_MOCK[0];
    for (const def of TAREAS) {
      if (!esCursoId(def.id)) continue;
      const fecha = h.tareas[def.id].plazo;
      let s = delGrupo.find((x) => x.cursoId === def.id && x.fecha === fecha && ocupados(x) < x.cupo);
      if (!s) {
        const usados = new Set(store.sesionesHechos.keys());
        const base = idSesion(h.grupoId, def.id);
        const id = usados.has(base) ? idSesion(h.grupoId, def.id, fecha, usados) : base;
        s = sesionPorDefecto({ id, cursoId: def.id, grupoId: h.grupoId, fecha, encargadoId });
        store.sesionesHechos.set(id, s);
      }
      s.inscritos.push({ ingresoId: h.id, estado: "inscrito", ...(cursoConSobrecosto(hoy, s.fecha) ? { sobrecosto: true } : {}) });
    }
  }

  /** Asistencia vigente en los hechos (incluye la sesión), para mutarla. */
  function vigenteHechos(ingresoId: IngresoId, cursoId: CursoId): { sesion: SesionCurso; asistencia: AsistenciaCurso } | null {
    return asistenciaVigente([...store.sesionesHechos.values()], ingresoId, cursoId);
  }

  function sesionDerivada(id: string): SesionCurso {
    const s = store.sesion(id);
    if (!s) throw new ApiError("no_encontrado", `No existe la sesión ${id}.`);
    return s;
  }

  /** Fecha de calendario real: una fecha inexistente ("2026-09-31") nunca llega a los hechos. */
  const fechaValida = esFechaValida;

  /** Datos de ficha limpios a partir de lo que llega del formulario (solo las claves presentes). */
  function limpiarFicha(c: CambiosFicha): Partial<TecnicoHechos> {
    const r: Partial<TecnicoHechos> = {};
    if (c.nombre !== undefined) r.nombre = c.nombre.trim();
    if (c.cargo !== undefined) r.cargo = c.cargo;
    if (c.rut !== undefined) r.rut = normalizarRut(c.rut) ?? c.rut.trim();
    if (c.telefono !== undefined) r.telefono = c.telefono.trim();
    if (c.email !== undefined) r.email = c.email.trim().toLowerCase();
    if (c.licenciaClaseB !== undefined) r.licenciaClaseB = Boolean(c.licenciaClaseB);
    if (c.preocupacional !== undefined) r.preocupacional = { ...c.preocupacional };
    if (c.tallas !== undefined) r.tallas = { calzado: c.tallas.calzado ?? null, ropa: c.tallas.ropa ?? null };
    return r;
  }

  /** Opcionales: texto vacío = quitar el dato. */
  function aplicarOpcionales(t: TecnicoHechos, c: CambiosFicha): void {
    for (const k of ["fechaNacimiento", "direccion", "comuna"] as const) {
      if (!(k in c)) continue;
      const v = c[k]?.trim();
      if (v) t[k] = v;
      else delete t[k];
    }
    if ("contactoEmergencia" in c) {
      const ce = c.contactoEmergencia;
      if (ce && ce.nombre?.trim() && ce.telefono?.trim()) t.contactoEmergencia = { nombre: ce.nombre.trim(), telefono: ce.telefono.trim() };
      else delete t.contactoEmergencia;
    }
  }

  /* ---------- RRHH ---------- */

  function crearIngresoHecho(input: NuevoIngresoInput & Actor): Ingreso {
        validarActor(input);
        const errores = validarNuevoIngreso(input, {
          hoy, feriados, proyectos: store.contexto.proyectos, rutsVigentes: rutsVigentes(),
        });
        if (Object.keys(errores).length) throw errorCampos(errores);
        const preAviso = input.preAviso ?? hoy;
        const grupo = grupoDe(input.diaD);
        const n = Math.max(0, ...[...store.ingresosHechos.keys()].map((k) => Number(k.replace(/\D/g, "")) || 0)) + 1;
        const num = String(n).padStart(2, "0");
        const tecnico: TecnicoHechos = {
          id: `tec-${num}`,
          nombre: input.tecnico.nombre.trim(),
          cargo: input.tecnico.cargo,
          rut: normalizarRut(input.tecnico.rut)!,
          telefono: "",
          email: "",
          licenciaClaseB: false,
          preocupacional: { fecha: preAviso, resultado: "aprobado" },
          tallas: { calzado: null, ropa: null },
          ...limpiarFicha(input.tecnico),
        };
        aplicarOpcionales(tecnico, input.tecnico);
        const tareas = {} as Record<TareaDefId, TareaHechos>;
        for (const def of TAREAS) {
          tareas[def.id] = {
            defId: def.id,
            areaId: def.areaId,
            responsableId: responsableDe(def.areaId, input.proyectoId),
            plazo: sumarHabiles(input.diaD, def.offset, feriados),
            cerradaEl: null,
          };
        }
        const h: IngresoHechos = {
          id: `ing-${num}`,
          tecnico,
          proyectoId: input.proyectoId,
          grupoId: grupo.id,
          diaD: input.diaD,
          preAviso,
          cancelado: false,
          tareas,
        };
        store.ingresosHechos.set(h.id, h);
        for (const tipo of TIPOS_SOLICITUD) agregarLinea(h, tipo);
        inscribirEnCursos(h);
        return derivado(h);
  }

  const { tieneSeleccionVigente, ...acreditacion } = crearOperacionesAcreditacion({ store, op, validarActor, evento, demoAcreditacion }, crearIngresoHecho);
  const ops: OperacionesV2 = {
    ...acreditacion,
    crearIngreso: (input) => op(() => {
      validarActor(input);
      const rut = normalizarRut(input.tecnico?.rut ?? "");
      if (rut && tieneSeleccionVigente(rut)) {
        throw new ApiError("conflicto", "Este RUT tiene una selección vigente. Acreditación debe confirmar el ingreso desde ese caso.");
      }
      return crearIngresoHecho(input);
    }),

    actualizarTecnico: (ingresoId, input) =>
      op(() => {
        validarActor(input);
        const h = ingresoHechos(ingresoId);
        exigirVigente(h);
        const { personaId, ...cambios } = input;
        const errores = validarFicha(cambios as Partial<DatosFicha>, { hoy, rutsVigentes: rutsVigentes(), ingresoId });
        if (Object.keys(errores).length) throw errorCampos(errores);
        Object.assign(h.tecnico, limpiarFicha(cambios));
        aplicarOpcionales(h.tecnico, cambios);
        // Refresca la copia del técnico en sus líneas y, si cambió talla o cargo, recalcula sus ítems.
        recalcularLineas(h, personaId);
        return derivado(h);
      }),

    cerrarTarea: (input) =>
      op(() => {
        validarActor(input);
        const h = ingresoHechos(input.ingresoId);
        const def = TAREA_POR_ID[input.tareaDefId];
        if (!def) throw new ApiError("validacion", `No existe la tarea ${input.tareaDefId}.`);
        exigirVigente(h);
        if (def.solicitudTipo) {
          throw new ApiError("validacion", `"${def.nombre}" se cierra desde Logística al entregar la solicitud.`, {
            solicitudId: h.tareas[def.id].solicitudId,
          });
        }
        if (def.id === "contrato" && h.tecnico.preocupacional?.resultado !== "aprobado") {
          throw new ApiError("validacion", "El preocupacional debe estar aprobado antes de firmar el contrato.");
        }
        if (def.id === "acred") throw new ApiError("validacion", "Confirma el resultado desde el caso de Acreditación.");
        const t = h.tareas[def.id];
        if (t.cerradaEl) throw new ApiError("transicion_invalida", `"${def.nombre}" ya está cerrada (${fmt(t.cerradaEl)}).`);
        const bloqueadaPor = derivado(h).tareas[def.id].bloqueadaPor;
        if (bloqueadaPor.length) {
          const nombres = bloqueadaPor.map((d) => TAREA_POR_ID[d].nombre).join(" y ");
          throw new ApiError("tarea_bloqueada", `"${def.nombre}" espera: ${nombres}.`, { bloqueadaPor });
        }
        if (def.id === "cuenta" && !store.contexto.personas.some((p) => p.id === input.personaId && p.areaId === "ti")) {
          throw new ApiError("validacion", "Solo TI puede confirmar que el correo fue creado.");
        }
        if (esCursoId(def.id)) {
          const v = vigenteHechos(h.id, def.id);
          if (v) {
            if (v.sesion.fecha > hoy) {
              throw new ApiError("validacion", `La sesión de ${def.nombre} es el ${fmt(v.sesion.fecha)}: aún no se realiza.`, { sesionId: v.sesion.id });
            }
            v.asistencia.estado = "aprobado";
            delete v.asistencia.motivo;
            t.cerradaEl = v.sesion.fecha;
            return derivado(h);
          }
        }
        const fecha = input.fecha ?? hoy;
        if (!fechaValida(fecha)) throw errorCampos({ fecha: "Fecha no válida." });
        if (fecha > hoy) throw errorCampos({ fecha: "No se puede cerrar con fecha futura." });
        if (def.esCurso && fecha < h.diaD) throw errorCampos({ fecha: "Un curso no puede cerrarse antes del Día D." });
        if (fecha < h.preAviso) throw errorCampos({ fecha: "La fecha es anterior al pre-aviso." });
        t.cerradaEl = fecha;
        return derivado(h);
      }),

    cancelarIngreso: (ingresoId, motivo, actor) =>
      op(() => {
        validarActor(actor);
        const texto = motivo?.trim();
        if (!texto) throw errorCampos({ motivo: "Indica el motivo de la cancelación." });
        const h = ingresoHechos(ingresoId);
        exigirVigente(h);
        if (derivado(h).estado === "operativo") {
          throw new ApiError("transicion_invalida", `${h.tecnico.nombre} ya está operativo: no se puede cancelar el ingreso.`);
        }
        h.cancelado = true;
        h.motivoCancelacion = texto;
        for (const s of store.solicitudesHechos.values()) {
          const l = s.lineas.find((x) => x.ingresoId === h.id);
          if (!l) continue;
          evento({ solicitudId: s.id, tipo: "linea_anulada", autorId: actor.personaId, lineaId: l.id, texto: `Línea anulada: ${h.tecnico.nombre} canceló su ingreso` });
          if (!estaAbierta(s.estado)) continue;
          const d = store.solicitud(s.id)!;
          if (d.contadores.lineas === 0) {
            cambiarEstadoSolicitud(s, "anulada", null, "Solicitud anulada: todos sus técnicos cancelaron");
          } else if (d.contadores.lineasEntregadas === d.contadores.lineas) {
            s.cerradaEl = d.lineas.reduce<ISODate | null>((m, x) => (x.entregadaEl && (!m || x.entregadaEl > m) ? x.entregadaEl : m), null);
            cambiarEstadoSolicitud(s, "entregada", null, "Solicitud entregada completa");
          }
        }
        return derivado(h);
      }),

    /* ---------- Capacitación ---------- */

    listSesiones: (f = {}) =>
      op(() =>
        store
          .sesiones()
          .filter(
            (s) =>
              (!f.desde || s.fecha >= f.desde) &&
              (!f.hasta || s.fecha <= f.hasta) &&
              (!f.cursoId || s.cursoId === f.cursoId) &&
              (!f.grupoId || s.grupoId === f.grupoId) &&
              (!f.ingresoId || s.inscritos.some((a) => a.ingresoId === f.ingresoId)),
          )
          .sort(compararSesiones),
      ),

    getSesion: (id) => op(() => sesionDerivada(id)),

    registrarAsistencia: (input) =>
      op(() => {
        validarActor(input);
        const s = store.sesionesHechos.get(input.sesionId);
        if (!s) throw new ApiError("no_encontrado", `No existe la sesión ${input.sesionId}.`);
        const h = ingresoHechos(input.ingresoId);
        exigirVigente(h);
        const estados = ["inscrito", "asistio", "aprobado", "reprobado", "ausente"];
        if (!estados.includes(input.estado)) {
          throw errorCampos({ estado: "Para mover a otra sesión, usa reprogramar." }, "Estado de asistencia no válido.");
        }
        const a = s.inscritos.find((x) => x.ingresoId === h.id);
        if (!a) throw new ApiError("validacion", `${h.tecnico.nombre} no está inscrito en esta sesión.`);
        if (a.estado === "reprogramado") throw new ApiError("transicion_invalida", "Esta inscripción se reprogramó a otra sesión.");
        if (input.nota !== undefined && !(typeof input.nota === "number" && input.nota >= 1 && input.nota <= 7)) {
          throw errorCampos({ nota: "La nota va de 1,0 a 7,0." });
        }
        if (input.estado !== "inscrito" && s.fecha > hoy) {
          throw new ApiError("validacion", `La sesión es el ${fmt(s.fecha)}: aún no se puede registrar asistencia.`);
        }
        const curso = CURSO_POR_ID[s.cursoId];
        const t = h.tareas[s.cursoId];
        // Con el curso ya aprobado, solo se puede tocar la asistencia que lo aprobó (para corregirla).
        if (t.cerradaEl && a.estado !== "aprobado") {
          throw new ApiError("transicion_invalida", `${h.tecnico.nombre} ya aprobó ${curso.nombre} el ${fmt(t.cerradaEl)}.`);
        }
        if (esVigente(input.estado) && !esVigente(a.estado)) {
          const otra = vigenteHechos(h.id, s.cursoId);
          if (otra && otra.sesion.id !== s.id) {
            throw new ApiError("conflicto", `${h.tecnico.nombre} tiene otra inscripción vigente en ${curso.nombre} (${fmt(otra.sesion.fecha)}).`, {
              sesionId: otra.sesion.id,
            });
          }
        }
        if (input.estado === "aprobado" && a.estado !== "aprobado") {
          const bloqueadaPor = derivado(h).tareas[s.cursoId].bloqueadaPor;
          if (bloqueadaPor.length) {
            const nombres = bloqueadaPor.map((d) => TAREA_POR_ID[d].nombre).join(" y ");
            throw new ApiError("tarea_bloqueada", `No se puede aprobar ${curso.nombre}: falta ${nombres}.`, { bloqueadaPor });
          }
          if (s.fecha < h.diaD) throw new ApiError("validacion", "La sesión es anterior al Día D del técnico.");
          t.cerradaEl = s.fecha;
        }
        if (a.estado === "aprobado" && input.estado !== "aprobado") {
          const dependientes = TAREAS.filter((d) => d.deps.includes(s.cursoId) && h.tareas[d.id].cerradaEl);
          if (dependientes.length) {
            throw new ApiError(
              "transicion_invalida",
              `No se puede deshacer la aprobación: ${dependientes.map((d) => d.nombre).join(", ")} ya está cerrada.`,
            );
          }
          t.cerradaEl = null;
        }
        a.estado = input.estado;
        if (input.nota !== undefined) a.nota = input.nota;
        else if (input.estado === "inscrito" || input.estado === "ausente") delete a.nota;
        const motivo = input.motivo?.trim();
        if (motivo) a.motivo = motivo;
        else delete a.motivo;
        return sesionDerivada(s.id);
      }),

    reprogramarCurso: (input) =>
      op(() => {
        validarActor(input);
        const motivo = input.motivo?.trim();
        if (!motivo) throw errorCampos({ motivo: "Indica el motivo de la reprogramación." });
        if (!esCursoId(input.cursoId)) throw errorCampos({ cursoId: "Curso no válido." });
        const h = ingresoHechos(input.ingresoId);
        exigirVigente(h);
        const curso = CURSO_POR_ID[input.cursoId];
        const t = h.tareas[input.cursoId];
        if (t.cerradaEl) throw new ApiError("transicion_invalida", `${h.tecnico.nombre} ya aprobó ${curso.nombre} (${fmt(t.cerradaEl)}).`);
        if (Boolean(input.sesionDestinoId) === Boolean(input.nuevaFecha)) {
          throw errorCampos({ destino: "Elige una sesión existente o una fecha nueva." });
        }
        const origen = vigenteHechos(h.id, input.cursoId);
        let destino: SesionCurso | undefined;
        if (input.sesionDestinoId) {
          destino = store.sesionesHechos.get(input.sesionDestinoId);
          if (!destino) throw new ApiError("no_encontrado", `No existe la sesión ${input.sesionDestinoId}.`);
          if (destino.cursoId !== input.cursoId) throw errorCampos({ destino: "La sesión es de otro curso." });
          if (destino.fecha < hoy) throw errorCampos({ destino: "La sesión ya pasó." });
          if (destino.fecha < h.diaD) throw errorCampos({ destino: "La sesión es anterior al Día D del técnico." });
        } else {
          const f = input.nuevaFecha!;
          if (!fechaValida(f) || !esHabil(f, feriados)) throw errorCampos({ nuevaFecha: "Elige un día hábil." });
          if (f < hoy) throw errorCampos({ nuevaFecha: "La fecha no puede estar en el pasado." });
          if (f < h.diaD) throw errorCampos({ nuevaFecha: "Un curso no puede ser antes del Día D." });
          const candidatas = [...store.sesionesHechos.values()]
            .filter(
              (x) =>
                x.cursoId === input.cursoId &&
                x.fecha === f &&
                ocupados(x) < x.cupo &&
                x.id !== origen?.sesion.id &&
                // Una sesión donde ya tiene historial (ausente, reprobado) no se reutiliza: se busca o crea otra.
                !x.inscritos.some((a) => a.ingresoId === h.id && a.estado !== "reprogramado"),
            )
            .sort((a, b) => Number(b.grupoId === h.grupoId) - Number(a.grupoId === h.grupoId));
          destino = candidatas[0];
          if (!destino) {
            const molde = origen?.sesion;
            const id = idSesion(h.grupoId, input.cursoId, f, new Set(store.sesionesHechos.keys()));
            destino = {
              ...sesionPorDefecto({ id, cursoId: input.cursoId, grupoId: h.grupoId, fecha: f, encargadoId: molde?.encargadoId ?? ENCARGADOS_MOCK[0] }),
              ...(molde ? { horaInicio: molde.horaInicio, horaFin: molde.horaFin, lugar: molde.lugar, modalidad: molde.modalidad } : {}),
            };
            if (molde?.relatorId) destino.relatorId = molde.relatorId;
            store.sesionesHechos.set(id, destino);
          }
        }
        // Un técnico tiene a lo más un registro por sesión. Solo se reutiliza uno "reprogramado";
        // una ausencia o reprobación en esa sesión es historial y no se pisa.
        const previo = destino.inscritos.find((a) => a.ingresoId === h.id);
        if (previo && esVigente(previo.estado)) throw errorCampos({ destino: `${h.tecnico.nombre} ya está inscrito en esa sesión.` });
        if (previo && previo.estado !== "reprogramado") {
          throw errorCampos({
            destino: `${h.tecnico.nombre} quedó ${previo.estado} en esa sesión: elige otra sesión o una fecha nueva.`,
          });
        }
        if (ocupados(destino) >= destino.cupo) {
          throw new ApiError("conflicto", "La sesión no tiene cupo.", { sesionId: destino.id, cupo: destino.cupo });
        }
        if (origen) {
          origen.asistencia.estado = "reprogramado";
          origen.asistencia.motivo = motivo;
          origen.asistencia.reprogramadaA = destino.id;
          delete origen.asistencia.nota;
        }
        if (previo) {
          previo.estado = "inscrito";
          delete previo.motivo;
          delete previo.nota;
          delete previo.reprogramadaA;
        } else {
          destino.inscritos.push({ ingresoId: h.id, estado: "inscrito" });
        }
        return sesionDerivada(destino.id);
      }),

    crearSesion: (input) =>
      op(() => {
        validarActor(input);
        const e: ErroresCampos = {};
        if (!esCursoId(input.cursoId)) e.cursoId = "Elige un curso.";
        if (!store.contexto.grupos.some((g) => g.id === input.grupoId)) e.grupoId = "Elige un grupo.";
        if (!fechaValida(input.fecha) || !esHabil(input.fecha, feriados)) e.fecha = "Elige un día hábil.";
        const c = esCursoId(input.cursoId) ? CURSO_POR_ID[input.cursoId] : undefined;
        const horaInicio = input.horaInicio ?? c?.horaInicio ?? "";
        const horaFin = input.horaFin ?? c?.horaFin ?? "";
        if (!ES_HORA.test(horaInicio) || !ES_HORA.test(horaFin) || horaFin <= horaInicio) e.horario = "Revisa el horario (HH:MM, término después del inicio).";
        const cupo = input.cupo ?? c?.cupo ?? 0;
        if (!Number.isInteger(cupo) || cupo < 1) e.cupo = "El cupo debe ser un entero mayor que cero.";
        const modalidad = input.modalidad ?? c?.modalidad;
        if (modalidad !== "presencial" && modalidad !== "online") e.modalidad = "Elige la modalidad.";
        const lugar = (input.lugar ?? c?.lugar ?? "").trim();
        if (!lugar) e.lugar = "Indica el lugar.";
        const encargado = store.contexto.personas.find((p) => p.id === input.encargadoId);
        if (!encargado || encargado.areaId !== "capacitacion") e.encargadoId = "Elige una persona de Capacitación.";
        if (input.relatorId && !store.contexto.personas.some((p) => p.id === input.relatorId)) e.relatorId = "Relator no válido.";
        const ingresoIds = [...new Set(input.ingresoIds ?? [])];
        if (Object.keys(e).length === 0) {
          const problemas: string[] = [];
          for (const id of ingresoIds) {
            const h = store.ingresosHechos.get(id);
            if (!h || h.cancelado) problemas.push(`${id}: no existe o está cancelado`);
            else if (h.tareas[input.cursoId].cerradaEl) problemas.push(`${h.tecnico.nombre}: ya aprobó el curso`);
            else if (input.fecha < h.diaD) problemas.push(`${h.tecnico.nombre}: la fecha es anterior a su Día D`);
            else if (vigenteHechos(id, input.cursoId)) problemas.push(`${h.tecnico.nombre}: tiene otra inscripción vigente (reprográmalo)`);
          }
          if (problemas.length) e.ingresoIds = problemas.join(" · ");
          else if (ingresoIds.length > cupo) e.cupo = `Hay ${ingresoIds.length} técnicos y el cupo es ${cupo}.`;
        }
        if (Object.keys(e).length) throw errorCampos(e);
        const id = idSesion(input.grupoId, input.cursoId, input.fecha, new Set(store.sesionesHechos.keys()));
        const s: SesionCurso = {
          id,
          cursoId: input.cursoId,
          grupoId: input.grupoId,
          fecha: input.fecha,
          horaInicio,
          horaFin,
          lugar,
          modalidad: modalidad!,
          ...(input.relatorId ? { relatorId: input.relatorId } : {}),
          encargadoId: input.encargadoId,
          cupo,
          inscritos: ingresoIds.map((ingresoId) => ({ ingresoId, estado: "inscrito" as const })),
        };
        store.sesionesHechos.set(id, s);
        return sesionDerivada(id);
      }),
  };
  return ops;
}
