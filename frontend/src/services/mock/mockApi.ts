/**
 * Implementación de IngresosApi sobre el store en memoria, usando las funciones de domain/.
 * Simula latencia de red y devuelve siempre copias (nunca referencias del store).
 */
import { derivarAvisos, resumenLogistica } from "@/domain/avisos";
import { comprometidoPorSku, construirCatastro } from "@/domain/catastro";
import { CATALOGO } from "./maestros";
import { ETIQUETA_ESTADO_SOLICITUD } from "@/domain/constantes";
import {
  aDetalle,
  compararUrgencia,
  estaAbierta,
  lineasEntregables,
  puedeLiberar,
  puedeMarcarLista,
  tallaPorDefinir,
  type SolicitudHechos,
} from "@/domain/solicitudes";
import type {
  EstadoSolicitud,
  EventoSolicitud,
  ISODateTime,
  Ingreso,
  ItemSolicitud,
  SolicitudDetalle,
  SolicitudId,
} from "@/domain/types";
import {
  ApiError,
  type Actor,
  type ActualizarItemsInput,
  type AjustarStockInput,
  type CambiarEstadoInput,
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
import { crearOperacionesV2, stockParaSku } from "./operacionesV2";
import { compararEventosDesc, crearStore, type MockStore } from "./store";

export interface OpcionesMock {
  /** Latencia simulada en milisegundos. 0 en pruebas. */
  latenciaMs?: number;
  /** Store a usar (por defecto, uno nuevo con los datos de ejemplo). */
  store?: MockStore;
}

const copiar = <T,>(x: T): T => structuredClone(x);

function esperar(ms: number): Promise<void> {
  return ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve();
}

function nombreItem(itemId: string): string {
  return CATALOGO.find((c) => c.id === itemId)?.nombre ?? itemId;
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
        validarActor(input);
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
        validarActor(input);
        const h = hechos(id);
        const s = store.solicitud(id)!;
        if (!puedeLiberar(s)) {
          throw new ApiError("transicion_invalida", "Solo se puede liberar una solicitud tomada o en preparación y sin entregas.");
        }
        for (const l of h.lineas) {
          for (const i of l.items) {
            const controla = CATALOGO.find((c) => c.id === i.itemId)?.controlaStock;
            if (i.estado === "reservado" && controla) i.estado = "pendiente";
          }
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

    cambiarEstadoSolicitud: (id, input: CambiarEstadoInput) =>
      op(() => {
        validarActor(input);
        const h = hechos(id);
        const s = store.solicitud(id)!;
        const quien = nombrePersona(input.personaId);
        const nota = input.nota?.trim() ? `: ${input.nota.trim()}` : "";
        if (input.estado === "en_preparacion" && (h.estado === "tomada" || h.estado === "lista")) {
          const texto = h.estado === "tomada" ? `${quien} empezó a preparar la solicitud${nota}` : `${quien} volvió la solicitud a preparación${nota}`;
          cambiarEstado(h, "en_preparacion", input.personaId, texto);
          return detalle(id);
        }
        if (input.estado === "lista" && h.estado === "en_preparacion") {
          if (!puedeMarcarLista(s)) {
            throw new ApiError("transicion_invalida", "Todavía hay ítems sin reservar.");
          }
          cambiarEstado(h, "lista", input.personaId, `${quien} marcó la solicitud lista para entrega${nota}`);
          return detalle(id);
        }
        throw new ApiError(
          "transicion_invalida",
          `No se puede pasar de "${ETIQUETA_ESTADO_SOLICITUD[h.estado]}" a "${ETIQUETA_ESTADO_SOLICITUD[input.estado]}".`,
        );
      }),

    actualizarItems: (id, input: ActualizarItemsInput) =>
      op(() => {
        validarActor(input);
        const h = hechos(id);
        exigirAbierta(h);
        if (!input.itemIds?.length) throw new ApiError("validacion", "Indica al menos un ítem.");
        const s = store.solicitud(id)!;
        const objetivo: { item: ItemSolicitud; tecnico: string }[] = [];
        for (const itemId of input.itemIds) {
          const linea = h.lineas.find((l) => l.items.some((i) => i.id === itemId));
          const lineaDerivada = s.lineas.find((l) => l.id === linea?.id);
          if (!linea || !lineaDerivada) throw new ApiError("validacion", `El ítem ${itemId} no pertenece a la solicitud.`);
          if (lineaDerivada.estado === "anulada" || lineaDerivada.estado === "entregada") {
            throw new ApiError("validacion", "No se pueden cambiar ítems de una línea entregada o anulada.");
          }
          const item = linea.items.find((i) => i.id === itemId)!;
          objetivo.push({ item, tecnico: linea.tecnico.nombre });
        }
        const quien = nombrePersona(input.personaId);

        if (input.estado === "reservado") {
          const sinTalla = objetivo.find((o) => tallaPorDefinir(o.item));
          if (sinTalla) {
            throw new ApiError("validacion", `Falta la talla de ${nombreItem(sinTalla.item.itemId).toLowerCase()} de ${sinTalla.tecnico} en su ficha (RRHH).`, {
              itemId: sinTalla.item.id,
            });
          }
          const resolviendo = objetivo.every((o) => o.item.estado === "faltante");
          if (!(h.estado === "tomada" || h.estado === "en_preparacion" || (resolviendo && estaAbierta(h.estado)))) {
            throw new ApiError("transicion_invalida", "Primero hay que tomar la solicitud.");
          }
          // Validar stock por SKU contra lo disponible (enBodega − comprometido en todas las abiertas).
          const comprometido = comprometidoPorSku(store.solicitudes());
          const pedido = new Map<string, number>();
          for (const { item } of objetivo) {
            if (item.estado === "reservado") continue;
            if (!CATALOGO.find((c) => c.id === item.itemId)?.controlaStock) continue;
            pedido.set(item.skuId, (pedido.get(item.skuId) ?? 0) + item.cantidad);
          }
          for (const [skuId, cantidad] of pedido) {
            const enBodega = store.stock.get(skuId)?.enBodega ?? 0;
            const disponible = enBodega - (comprometido.get(skuId) ?? 0);
            if (disponible < cantidad) {
              throw new ApiError("stock_insuficiente", `No hay stock suficiente: se piden ${cantidad} y hay ${Math.max(0, disponible)} disponibles.`, {
                skuId, disponible: Math.max(0, disponible), solicitado: cantidad,
              });
            }
          }
        } else if (input.estado === "faltante") {
          if (!(h.estado === "tomada" || h.estado === "en_preparacion" || h.estado === "lista")) {
            throw new ApiError("transicion_invalida", "Primero hay que tomar la solicitud.");
          }
        } else if (input.estado !== "pendiente") {
          throw new ApiError("validacion", "Estado de ítem no válido.");
        }

        for (const { item, tecnico } of objetivo) {
          const anterior = item.estado;
          if (anterior === input.estado) continue;
          item.estado = input.estado;
          if (input.estado === "faltante") item.nota = input.nota?.trim() || undefined;
          else delete item.nota;
          const nombre = nombreItem(item.itemId) + (item.talla ? " " + item.talla : "");
          if (anterior === "faltante") {
            evento({
              solicitudId: id, tipo: "faltante_resuelto", autorId: input.personaId, itemSolicitudId: item.id,
              texto: `${quien} resolvió la falta de stock de ${nombre} para ${tecnico}`,
            });
          }
          if (input.estado === "reservado") {
            evento({
              solicitudId: id, tipo: "item_reservado", autorId: input.personaId, itemSolicitudId: item.id,
              texto: `${quien} reservó ${nombre} para ${tecnico}`,
            });
          } else if (input.estado === "faltante") {
            evento({
              solicitudId: id, tipo: "faltante_marcado", autorId: input.personaId, itemSolicitudId: item.id,
              texto: `${quien} marcó falta de stock: ${nombre} (${item.cantidad}) para ${tecnico}` + (item.nota ? `. Nota: ${item.nota}` : ""),
            });
          }
        }

        // Transiciones automáticas.
        if (h.estado === "tomada" && (input.estado === "reservado" || input.estado === "faltante")) {
          cambiarEstado(h, "en_preparacion", input.personaId, `${quien} empezó a preparar la solicitud`);
        }
        if (h.estado === "lista" && input.estado !== "reservado") {
          cambiarEstado(h, "en_preparacion", input.personaId, `La solicitud volvió a preparación`);
        }
        return detalle(id);
      }),

    entregarLineas: (id, input: EntregarLineasInput) =>
      op(() => {
        validarActor(input);
        const h = hechos(id);
        if (!(h.estado === "en_preparacion" || h.estado === "lista")) {
          throw new ApiError("transicion_invalida", "Solo se entrega una solicitud en preparación o lista para entrega.");
        }
        if (!input.lineaIds?.length) throw new ApiError("validacion", "Indica al menos un técnico a entregar.");
        const s = store.solicitud(id)!;
        const entregables = new Set(lineasEntregables(s).map((l) => l.id));
        for (const lineaId of input.lineaIds) {
          const l = s.lineas.find((x) => x.id === lineaId);
          if (!l) throw new ApiError("validacion", `La línea ${lineaId} no pertenece a la solicitud.`);
          if (l.estado === "entregada" || l.estado === "anulada") {
            throw new ApiError("transicion_invalida", `La línea de ${l.tecnico.nombre} ya está ${l.estado}.`);
          }
          if (l.bloqueadaPor.length) {
            throw new ApiError("linea_bloqueada", `La entrega a ${l.tecnico.nombre} espera otra tarea.`, {
              lineaId, bloqueadaPor: l.bloqueadaPor,
            });
          }
          if (!entregables.has(lineaId)) {
            throw new ApiError("transicion_invalida", `A ${l.tecnico.nombre} le faltan ítems por reservar.`);
          }
        }
        const fecha = input.fecha ?? hoy;
        const quien = nombrePersona(input.personaId);
        for (const lineaId of input.lineaIds) {
          const l = h.lineas.find((x) => x.id === lineaId)!;
          for (const i of l.items) {
            if (CATALOGO.find((c) => c.id === i.itemId)?.controlaStock) {
              const st = store.stock.get(i.skuId);
              if (st) {
                st.enBodega = Math.max(0, st.enBodega - i.cantidad);
                st.actualizadoEl = hoy;
              }
            }
            i.estado = "entregado";
            delete i.nota;
          }
          l.entregadaEl = fecha;
          l.entregadaPorId = input.personaId;
          // Cerrar la tarea del ingreso: así la jefatura ve la entrega en su matriz.
          const ing = store.ingresosHechos.get(l.ingresoId);
          if (ing) ing.tareas[l.tareaDefId].cerradaEl = fecha;
          evento({ solicitudId: id, tipo: "linea_entregada", autorId: input.personaId, lineaId, texto: textoEntrega(h.tipo, quien, l.tecnico.nombre) });
        }
        const despues = store.solicitud(id)!;
        if (despues.contadores.lineasEntregadas === despues.contadores.lineas) {
          h.cerradaEl = fecha;
          cambiarEstado(h, "entregada", input.personaId, "Solicitud entregada completa");
        }
        return detalle(id);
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

    ajustarStock: (skuId, input: AjustarStockInput) =>
      op(() => {
        validarActor(input);
        // Un SKU válido del catálogo que aún no tiene stock (talla nueva) se crea al ajustarlo.
        const st = store.stock.get(skuId) ?? stockParaSku(skuId, hoy);
        if (!st) throw new ApiError("no_encontrado", `No existe el SKU ${skuId}.`);
        const valido = (n: unknown) => n === undefined || (Number.isInteger(n) && (n as number) >= 0);
        if (input.enBodega === undefined && input.enCompra === undefined) {
          throw new ApiError("validacion", "Indica el nuevo conteo en bodega o las unidades en compra.");
        }
        if (!valido(input.enBodega) || !valido(input.enCompra)) {
          throw new ApiError("validacion", "Las cantidades deben ser números enteros mayores o iguales a cero.");
        }
        store.stock.set(skuId, st);
        if (input.enBodega !== undefined) st.enBodega = input.enBodega;
        if (input.enCompra !== undefined) st.enCompra = input.enCompra;
        st.actualizadoEl = hoy;
        return st;
      }),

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
    ...crearOperacionesV2({ store, op, validarActor, evento }),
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
