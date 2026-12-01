/**
 * Implementación de IngresosApi sobre el store en memoria, usando las funciones de domain/.
 * Simula latencia de red y devuelve siempre copias (nunca referencias del store).
 */
import { derivarAvisos, resumenLogistica } from "@/domain/avisos";
import { construirCatastro } from "@/domain/catastro";
import { CATALOGO } from "./maestros";
import { ETIQUETA_ESTADO_SOLICITUD } from "@/domain/constantes";
import {
  aDetalle,
  compararUrgencia,
  estaAbierta,
  puedeLiberar,
  type LineaHechos,
  type SolicitudHechos,
} from "@/domain/solicitudes";
import type {
  EstadoSolicitud,
  EventoSolicitud,
  ISODateTime,
  Ingreso,
  SolicitudDetalle,
  SolicitudId,
} from "@/domain/types";
import {
  ApiError,
  type Actor,
  type ComentarInput,
  type EntregarLineasInput,
  type FiltroActividad,
  type FiltroAvisos,
  type FiltroCatastro,
  type FiltroIngresos,
  type FiltroResumenLogistica,
  type FiltroSolicitudes,
  type IngresosApi,
} from "../api";
import { nombrePersona, textoEntrega, type EventoNuevo } from "./generarLogistica";
import { crearOperacionesV2 } from "./operacionesV2";
import { altaSistemaRegistrada, motivosBloqueo, solicitudSuiteRegistrada, textoBloqueos } from "@/domain/frentes";
import { esFechaValida } from "@/domain/fechas";
import { procesarEntregas } from "./entregasExternas";
import { compararEventosDesc, crearStore, type MockStore } from "./store";

export interface OpcionesMock {
  /** Latencia simulada en milisegundos. 0 en pruebas. */
  latenciaMs?: number;
  /** Store a usar (por defecto, uno nuevo con los datos de ejemplo). */
  store?: MockStore;
  /** Casos y folios de Acreditación de demostración. Solo la app los activa. */
  demoAcreditacion?: boolean;
}

const copiar = <T,>(x: T): T => structuredClone(x);

function esperar(ms: number): Promise<void> {
  return ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve();
}

export function crearMockApi(opciones: OpcionesMock = {}): IngresosApi & { store: MockStore } {
  const store = opciones.store ?? crearStore();
  const latencia = opciones.latenciaMs ?? 0;
  const hoy = store.hoy;

  /** Ejecuta una operación tras la latencia simulada, devolviendo una copia del resultado. */
  async function op<T>(fn: () => T): Promise<T> {
    await esperar(latencia);
    return copiar(fn());
  }

  /* ---------- Ayudas ---------- */

  function hechos(id: SolicitudId): SolicitudHechos {
    const h = store.solicitudesHechos.get(id);
    if (!h) throw new ApiError("no_encontrado", `No existe la solicitud ${id}.`);
    return h;
  }

  function detalle(id: SolicitudId): SolicitudDetalle {
    const s = store.solicitud(id);
    if (!s) throw new ApiError("no_encontrado", `No existe la solicitud ${id}.`);
    return aDetalle(s, store.historial(id));
  }

  function validarActor(input: Actor | undefined): void {
    if (!input?.personaId) throw new ApiError("validacion", "Falta indicar quién realiza la acción.");
    if (!store.contexto.personas.some((p) => p.id === input.personaId)) {
      throw new ApiError("validacion", "La persona indicada no existe.");
    }
  }

  /** Instante actual sobre la fecha de corte, siempre posterior al último evento registrado. */
  function ahora(): ISODateTime {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    const ss = String(d.getSeconds()).padStart(2, "0");
    let f = `${hoy}T${hh}:${mm}:${ss}-03:00`;
    const ultimo = store.eventos.reduce<string>((m, e) => (e.fecha > m ? e.fecha : m), "");
    if (f <= ultimo) f = sumarSegundo(ultimo);
    return f;
  }

  function evento(e: Omit<EventoNuevo, "fecha">): EventoSolicitud {
    return store.registrarEvento({ ...e, fecha: ahora() });
  }

  function cambiarEstado(h: SolicitudHechos, nuevo: EstadoSolicitud, autorId: string, texto: string): void {
    const anterior = h.estado;
    if (anterior === nuevo) return;
    h.estado = nuevo;
    evento({ solicitudId: h.id, tipo: "estado_cambiado", autorId, texto, estadoAnterior: anterior, estadoNuevo: nuevo });
  }

  function exigirAbierta(h: SolicitudHechos): void {
    if (!estaAbierta(h.estado)) {
      throw new ApiError("transicion_invalida", `La solicitud está ${ETIQUETA_ESTADO_SOLICITUD[h.estado].toLowerCase()} y ya no admite cambios.`);
    }
  }

  function exigirBodega(input: Actor) {
    validarActor(input);
    if (!store.contexto.personas.some((p) => p.id === input.personaId && p.areaId === "logistica" && !p.generica)) {
      throw new ApiError("validacion", "Esta acción corresponde a Logística.");
    }
  }

  function cerrarLinea(h: SolicitudHechos, l: LineaHechos, fecha: string, personaId: string, texto: string) {
    for (const i of l.items) {
      i.estado = "entregado";
      delete i.nota;
    }
    l.entregadaEl = fecha;
    l.entregadaPorId = personaId;
    store.ingresosHechos.get(l.ingresoId)!.tareas[l.tareaDefId].cerradaEl = fecha;
    evento({ solicitudId: h.id, tipo: "linea_entregada", autorId: personaId, lineaId: l.id, texto });
    const activas = h.lineas.filter((x) => !store.ingresosHechos.get(x.ingresoId)?.cancelado);
    if (activas.every((x) => x.entregadaEl)) {
      h.cerradaEl = activas.reduce((max, x) => x.entregadaEl! > max ? x.entregadaEl! : max, fecha);
      cambiarEstado(h, "entregada", personaId, "Solicitud completada");
    } else if (h.estado === "tomada") {
      cambiarEstado(h, "en_preparacion", personaId, "Solicitud con confirmaciones en curso");
    }
  }

  function gestionExterna(): never {
    throw new ApiError("transicion_invalida", "El stock, las reservas y los movimientos se gestionan en el aplicativo de Logística.");
  }

  /* ---------- Implementación ---------- */

  const api: IngresosApi & { store: MockStore } = {
    store,

    getContexto: () => op(() => store.contexto),

    listIngresos: (filtro: FiltroIngresos = {}) =>
      op(() =>
        store
          .ingresos()
          .filter(
            (i: Ingreso) =>
              (!filtro.proyectoId || i.proyectoId === filtro.proyectoId) &&
              (!filtro.grupoId || i.grupoId === filtro.grupoId) &&
              (!filtro.estado || i.estado === filtro.estado),
          ),
      ),

    getIngreso: (id) =>
      op(() => {
        const i = store.ingresos().find((x) => x.id === id);
        if (!i) throw new ApiError("no_encontrado", `No existe el ingreso ${id}.`);
        return i;
      }),

    listSolicitudes: (f: FiltroSolicitudes = {}) =>
      op(() => {
        const q = f.q?.trim().toLowerCase() ?? "";
        const proyectos = store.contexto.proyectos;
        return store
          .solicitudes()
          .filter((s) => {
            if (f.estados?.length && !f.estados.includes(s.estado)) return false;
            if (f.soloAbiertas && !estaAbierta(s.estado)) return false;
            if (f.tipo && s.tipo !== f.tipo) return false;
            if (f.proyectoId && s.proyectoId !== f.proyectoId) return false;
            if (f.grupoId && s.grupoId !== f.grupoId) return false;
            if (f.responsableId && s.responsableId !== f.responsableId) return false;
            if (f.ingresoId && !s.lineas.some((l) => l.ingresoId === f.ingresoId)) return false;
            if (f.soloConFaltaStock && !s.faltaStock) return false;
            if (f.soloAtrasadas && !(estaAbierta(s.estado) && !s.enEspera && s.plazo.diasRestantes < 0)) return false;
            if (q) {
              const proyecto = proyectos.find((p) => p.id === s.proyectoId)?.nombre ?? "";
              const textos = [s.folio, proyecto, ...s.lineas.map((l) => l.tecnico.nombre)].map((t) => t.toLowerCase());
              if (!textos.some((t) => t.includes(q))) return false;
            }
            return true;
          })
          .sort(compararUrgencia);
      }),

    getSolicitud: (id) => op(() => detalle(id)),

    tomarSolicitud: (id, input) =>
      op(() => {
        exigirBodega(input);
        const h = hechos(id);
        if (h.estado === "nueva" && !h.responsableId) {
          h.estado = "tomada";
          h.responsableId = input.personaId;
          h.tomadaEl = hoy;
          evento({
            solicitudId: id, tipo: "tomada", autorId: input.personaId,
            texto: `${nombrePersona(input.personaId)} tomó la solicitud`, estadoAnterior: "nueva", estadoNuevo: "tomada",
          });
          return detalle(id);
        }
        if (h.responsableId && h.responsableId !== input.personaId) {
          throw new ApiError("conflicto", `${nombrePersona(h.responsableId)} ya tomó esta solicitud.`, {
            responsableId: h.responsableId,
          });
        }
        throw new ApiError("transicion_invalida", "La solicitud ya fue tomada.");
      }),

    liberarSolicitud: (id, input) =>
      op(() => {
        exigirBodega(input);
        const h = hechos(id);
        if (h.responsableId !== input.personaId) throw new ApiError("conflicto", "Solo el responsable puede liberar el seguimiento.");
        const s = store.solicitud(id)!;
        if (!puedeLiberar(s)) {
          throw new ApiError("transicion_invalida", "Solo se puede liberar una solicitud tomada o en preparación y sin entregas.");
        }
        const anterior = h.estado;
        h.estado = "nueva";
        h.responsableId = null;
        h.tomadaEl = null;
        evento({
          solicitudId: id, tipo: "liberada", autorId: input.personaId,
          texto: `${nombrePersona(input.personaId)} liberó la solicitud`, estadoAnterior: anterior, estadoNuevo: "nueva",
        });
        return detalle(id);
      }),

    cambiarEstadoSolicitud: () => op(gestionExterna),
    actualizarItems: () => op(gestionExterna),

    registrarAltaSistema: (ingresoId, input) =>
      op(() => {
        validarActor(input);
        const persona = store.contexto.personas.find((p) => p.id === input.personaId);
        if (!persona || persona.generica || (persona.areaId !== "logistica" && persona.areaId !== "ti")) {
          throw new ApiError("validacion", "Solo Logística o TI pueden registrar el alta en sistema.");
        }
        const ingreso = store.ingresosHechos.get(ingresoId);
        if (!ingreso) throw new ApiError("no_encontrado", `No existe el ingreso ${ingresoId}.`);
        if (ingreso.cancelado) throw new ApiError("transicion_invalida", "El ingreso está cancelado.");
        if (!altaSistemaRegistrada(ingreso)) {
          ingreso.tareas.cuenta.altaSistemaEl = hoy;
          ingreso.tareas.cuenta.altaSistemaPorId = input.personaId;
          const { solicitudId, lineaId } = ingreso.tareas.suite;
          if (solicitudId && lineaId) {
            evento({ solicitudId, tipo: "comentario", autorId: input.personaId, lineaId, texto: `Alta en sistema registrada para ${ingreso.tecnico.nombre}` });
          }
        }
        return store.ingresos().find((i) => i.id === ingresoId)!;
      }),

    registrarSolicitudSuite: (id, input) =>
      op(() => {
        exigirBodega(input);
        const h = hechos(id);
        const linea = h.lineas.find((l) => l.id === input.lineaId);
        const ingreso = linea && store.ingresosHechos.get(linea.ingresoId);
        if (h.tipo !== "suite" || !ingreso || ingreso.cancelado) {
          throw new ApiError("validacion", "Selecciona una solicitud de Suite de un técnico vigente.");
        }
        if (solicitudSuiteRegistrada(ingreso)) return detalle(id);
        exigirAbierta(h);
        ingreso.tareas.suite.solicitadaEl = hoy;
        ingreso.tareas.suite.solicitadaPorId = input.personaId;
        evento({ solicitudId: id, tipo: "comentario", autorId: input.personaId, lineaId: input.lineaId, texto: `Solicitud de Suite registrada para ${ingreso.tecnico.nombre}` });
        return detalle(id);
      }),

    entregarLineas: (id, input: EntregarLineasInput) =>
      op(() => {
        exigirBodega(input);
        const h = hechos(id);
        if (h.tipo !== "suite") gestionExterna();
        exigirAbierta(h);
        if (!input.lineaIds?.length) throw new ApiError("validacion", "Indica al menos un técnico.");
        const fecha = input.fecha ?? hoy;
        const lineas = [...new Set(input.lineaIds)].map((idLinea) => {
          const l = h.lineas.find((x) => x.id === idLinea);
          const ingreso = l && store.ingresosHechos.get(l.ingresoId);
          if (!l || !ingreso || ingreso.cancelado || l.entregadaEl) throw new ApiError("validacion", "La línea no está vigente.");
          const motivos = motivosBloqueo("suite", ingreso);
          if (motivos.length) throw new ApiError("linea_bloqueada", textoBloqueos(motivos));
          const previas = [ingreso.tareas.cuenta.cerradaEl, ingreso.tareas.cuenta.altaSistemaEl, ingreso.tareas.suite.solicitadaEl];
          if (!esFechaValida(fecha) || fecha > hoy || previas.some((f) => f && f > fecha)) {
            throw new ApiError("validacion", "La fecha no puede ser anterior al correo de TI, al alta en sistema ni a la solicitud de Suite, ni superar el corte.");
          }
          return l;
        });
        const quien = nombrePersona(input.personaId);
        for (const l of lineas) cerrarLinea(h, l, fecha, input.personaId, textoEntrega("suite", quien, l.tecnico.nombre));
        return detalle(id);
      }),

    importarEntregas: (input) =>
      op(() => {
        exigirBodega(input);
        return procesarEntregas(store, input, ({ solicitud, linea }, estado, fecha) => {
          if (estado === "completa") {
            cerrarLinea(solicitud, linea, fecha, input.personaId, `Entrega externa completa para ${linea.tecnico.nombre} (${fecha})`);
          } else {
            linea.entregaParcialEl = fecha;
            evento({ solicitudId: solicitud.id, tipo: "comentario", autorId: input.personaId, lineaId: linea.id, texto: `Entrega externa parcial para ${linea.tecnico.nombre} (${fecha})` });
            if (solicitud.estado === "tomada") cambiarEstado(solicitud, "en_preparacion", input.personaId, "Solicitud con confirmaciones en curso");
          }
        });
      }),

    comentarSolicitud: (id, input: ComentarInput) =>
      op(() => {
        validarActor(input);
        hechos(id);
        const texto = input.texto?.trim();
        if (!texto) throw new ApiError("validacion", "El comentario está vacío.");
        evento({ solicitudId: id, tipo: "comentario", autorId: input.personaId, texto: `${nombrePersona(input.personaId)}: ${texto}` });
        return detalle(id);
      }),

    getCatastro: (filtro: FiltroCatastro = {}) =>
      op(() => construirCatastro(store.solicitudes(), [...store.stock.values()], CATALOGO, filtro, hoy)),

    ajustarStock: () => op(gestionExterna),

    getResumenLogistica: (filtro: FiltroResumenLogistica = {}) =>
      op(() => resumenLogisticaDe(store, filtro)),

    listAvisos: (filtro: FiltroAvisos = {}) => op(() => avisosOrdenados(store, filtro)),

    listActividadLogistica: (filtro: FiltroActividad = {}) =>
      op(() => {
        const limite = filtro.limite ?? 10;
        return store.eventos
          .filter((e) => {
            if (e.autorId === null) return false;
            const h = store.solicitudesHechos.get(e.solicitudId);
            if (!h) return false;
            if (filtro.proyectoId && h.proyectoId !== filtro.proyectoId) return false;
            if (filtro.grupoId && h.grupoId !== filtro.grupoId) return false;
            return true;
          })
          .sort(compararEventosDesc)
          .slice(0, limite);
      }),

    // v2: RRHH y Capacitación (operacionesV2.ts).
    ...crearOperacionesV2({ store, op, validarActor, evento, demoAcreditacion: opciones.demoAcreditacion }),
  };
  return api;
}

function avisosOrdenados(store: MockStore, filtro: FiltroAvisos) {
  const ingresos = store.ingresosPorId();
  return derivarAvisos(store.solicitudes(ingresos), ingresos, store.contexto, filtro);
}

function resumenLogisticaDe(store: MockStore, filtro: FiltroResumenLogistica) {
  const solicitudes = store.solicitudes();
  const catastro = construirCatastro(solicitudes, [...store.stock.values()], CATALOGO, { ...filtro }, store.hoy);
  return resumenLogistica(solicitudes, catastro.totales.unidadesAComprar, filtro);
}

/** Suma un segundo a un instante "YYYY-MM-DDTHH:MM:SS-03:00" manteniendo el formato. */
function sumarSegundo(f: ISODateTime): ISODateTime {
  const ms = Date.parse(f) + 1000 - 3 * 3600_000;
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}T${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}-03:00`;
}
