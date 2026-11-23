/**
 * Contrato de la capa de servicios.
 *
 * Toda la interfaz de usuario habla con los datos SOLO a través de `IngresosApi`.
 * Hoy la implementa services/mock/mockApi.ts (datos de ejemplo deterministas, en memoria);
 * mañana, services/http/httpApi.ts contra el backend REST (ver ARQUITECTURA.md, sección 7).
 *
 * Convenciones:
 * - Todos los métodos son async y devuelven objetos nuevos (nunca referencias mutables del store).
 * - Los estados derivados (estado de tarea, semáforos, plazos, contadores) vienen ya calculados
 *   a la fecha de corte `Contexto.hoy`. El cliente no los recalcula.
 * - Las mutaciones devuelven la entidad actualizada. Entregar una línea además cierra la tarea
 *   del ingreso correspondiente: tras cualquier mutación hay que invalidar ingresos, solicitudes,
 *   catastro y avisos (lo hace services/queries.ts).
 * - Los errores se lanzan como `ApiError`.
 * - Archivo congelado tras el paquete 0. Solo interfaz y tipos de entrada/salida.
 */

import type {
  Aviso,
  Catastro,
  CategoriaItem,
  Contexto,
  EstadoIngresoId,
  EstadoSolicitud,
  EventoSolicitud,
  GrupoId,
  Ingreso,
  IngresoId,
  ISODate,
  ItemSolicitudId,
  LineaId,
  PersonaId,
  ProyectoId,
  ResumenLogistica,
  SkuId,
  Solicitud,
  SolicitudDetalle,
  SolicitudId,
  Stock,
  TipoAviso,
  TipoSolicitud,
} from "../domain/types";

/* ------------------------------------------------------------------ */
/* Errores                                                             */
/* ------------------------------------------------------------------ */

export type ApiErrorCodigo =
  | "no_encontrado"
  /** La transición de estado pedida no es válida desde el estado actual. */
  | "transicion_invalida"
  /** Otra persona ya tomó la solicitud, o cambió desde que se leyó. */
  | "conflicto"
  /** La línea espera a otra área (p. ej. cuenta de TI) y no se puede entregar. */
  | "linea_bloqueada"
  /** Se intentó reservar más unidades que las disponibles en bodega. */
  | "stock_insuficiente"
  | "validacion"
  | "red";

export class ApiError extends Error {
  readonly codigo: ApiErrorCodigo;
  /** Datos adicionales para la interfaz (p. ej. quién tiene tomada la solicitud). */
  readonly detalle?: Record<string, unknown>;

  constructor(codigo: ApiErrorCodigo, mensaje: string, detalle?: Record<string, unknown>) {
    super(mensaje);
    this.name = "ApiError";
    this.codigo = codigo;
    this.detalle = detalle;
  }
}

/* ------------------------------------------------------------------ */
/* Entradas                                                            */
/* ------------------------------------------------------------------ */

/**
 * Filtro de ingresos en el servidor. La vista de jefatura pide la lista completa
 * y aplica sus filtros en el cliente (domain/filtros.ts), igual que el prototipo;
 * estos parámetros existen para cuando el volumen real lo exija.
 */
export interface FiltroIngresos {
  proyectoId?: ProyectoId;
  grupoId?: GrupoId;
  estado?: EstadoIngresoId;
}

export interface FiltroSolicitudes {
  /** Uno o varios estados. Sin valor = todos. */
  estados?: EstadoSolicitud[];
  /** Atajo: excluye "entregada" y "anulada". */
  soloAbiertas?: boolean;
  tipo?: TipoSolicitud;
  proyectoId?: ProyectoId;
  grupoId?: GrupoId;
  /** Tomadas por esta persona. */
  responsableId?: PersonaId;
  /** Solo las que contienen a este técnico (para la ficha del técnico). */
  ingresoId?: IngresoId;
  soloConFaltaStock?: boolean;
  soloAtrasadas?: boolean;
  /** Busca en folio, proyecto y nombre de técnico. */
  q?: string;
}

export interface FiltroCatastro {
  categoria?: CategoriaItem;
  proyectoId?: ProyectoId;
  grupoId?: GrupoId;
  /** Considera solo solicitudes cuyo plazo es igual o anterior a esta fecha. Sin valor = todas las abiertas. */
  plazoHasta?: ISODate;
  soloConFaltante?: boolean;
}

/** Acota avisos y resumen de logística a lo que la jefatura está mirando. */
export interface FiltroAvisos {
  proyectoId?: ProyectoId;
  grupoId?: GrupoId;
  tipos?: TipoAviso[];
}

export interface FiltroResumenLogistica {
  proyectoId?: ProyectoId;
  grupoId?: GrupoId;
}

export interface FiltroActividad {
  proyectoId?: ProyectoId;
  grupoId?: GrupoId;
  /** Máximo de eventos, del más reciente al más antiguo. Por defecto 10. */
  limite?: number;
}

/** Quién ejecuta la acción. Con backend real saldrá del token y este campo se ignora. */
export interface Actor {
  personaId: PersonaId;
}

/** Etapas a las que se puede mover una solicitud a mano. "entregada" y "anulada" son automáticas. */
export type EstadoSolicitudManual = Extract<EstadoSolicitud, "en_preparacion" | "lista">;

export interface CambiarEstadoInput extends Actor {
  estado: EstadoSolicitudManual;
  nota?: string;
}

/**
 * Cambio de estado de ítems dentro de una solicitud.
 * - "reservado": aparta la unidad (suma a comprometido). Falla con stock_insuficiente si no hay.
 * - "faltante": declara que no hay stock; activa la marca "Falta stock / requiere compra".
 * - "pendiente": deshace cualquiera de las dos anteriores.
 */
export interface ActualizarItemsInput extends Actor {
  itemIds: ItemSolicitudId[];
  estado: "pendiente" | "reservado" | "faltante";
  /** Observación visible para la jefatura ("llega el 18 nov"). */
  nota?: string;
}

export interface EntregarLineasInput extends Actor {
  /** Líneas a entregar. Deben estar "lista" y sin bloqueo. */
  lineaIds: LineaId[];
  /** Fecha de entrega. Por defecto, la fecha de corte. */
  fecha?: ISODate;
}

export interface ComentarInput extends Actor {
  texto: string;
}

export interface AjustarStockInput extends Actor {
  /** Nuevo conteo físico en bodega. */
  enBodega?: number;
  /** Unidades con orden de compra en curso. */
  enCompra?: number;
  nota?: string;
}

/* ------------------------------------------------------------------ */
/* Servicio                                                            */
/* ------------------------------------------------------------------ */

export interface IngresosApi {
  /* ---------- Contexto ---------- */

  /** Datos maestros y fecha de corte. Se carga una vez al iniciar la aplicación. */
  getContexto(): Promise<Contexto>;

  /* ---------- Ingresos (vista de jefatura) ---------- */

  /** Todos los ingresos con sus tareas y estados derivados. */
  listIngresos(filtro?: FiltroIngresos): Promise<Ingreso[]>;

  /** Un ingreso. Lanza no_encontrado. */
  getIngreso(id: IngresoId): Promise<Ingreso>;

  /* ---------- Logística: solicitudes ---------- */

  /** Bandeja. Orden por defecto: más urgente primero (atrasadas, luego menor plazo). */
  listSolicitudes(filtro?: FiltroSolicitudes): Promise<Solicitud[]>;

  /** Solicitud con historial y acciones permitidas. Lanza no_encontrado. */
  getSolicitud(id: SolicitudId): Promise<SolicitudDetalle>;

  /** nueva → tomada. Lanza conflicto si ya la tomó otra persona. */
  tomarSolicitud(id: SolicitudId, input: Actor): Promise<SolicitudDetalle>;

  /** tomada | en_preparacion → nueva. Solo sin líneas entregadas; libera las reservas. */
  liberarSolicitud(id: SolicitudId, input: Actor): Promise<SolicitudDetalle>;

  /**
   * Avance manual de etapa:
   * tomada → en_preparacion · en_preparacion → lista (exige todos los ítems reservados) ·
   * lista → en_preparacion. Lanza transicion_invalida.
   */
  cambiarEstadoSolicitud(id: SolicitudId, input: CambiarEstadoInput): Promise<SolicitudDetalle>;

  /** Reserva ítems, los marca faltantes o los devuelve a pendiente. */
  actualizarItems(id: SolicitudId, input: ActualizarItemsInput): Promise<SolicitudDetalle>;

  /**
   * Entrega una o más líneas. Descuenta stock, cierra la tarea del ingreso de cada técnico
   * y, si era la última línea, deja la solicitud en "entregada".
   * Lanza linea_bloqueada o transicion_invalida.
   */
  entregarLineas(id: SolicitudId, input: EntregarLineasInput): Promise<SolicitudDetalle>;

  /** Agrega una nota a la bitácora de la solicitud. */
  comentarSolicitud(id: SolicitudId, input: ComentarInput): Promise<SolicitudDetalle>;

  /* ---------- Logística: catastro y stock ---------- */

  /** Necesario vs. stock vs. comprometido por ítem y talla. */
  getCatastro(filtro?: FiltroCatastro): Promise<Catastro>;

  /** Corrige el conteo en bodega o registra una compra en curso. */
  ajustarStock(skuId: SkuId, input: AjustarStockInput): Promise<Stock>;

  /* ---------- Lo que ve la jefatura sobre Logística ---------- */

  /** Indicadores del bloque "Solicitudes a Logística". */
  getResumenLogistica(filtro?: FiltroResumenLogistica): Promise<ResumenLogistica>;

  /** Avisos vigentes, del más grave al menos grave. */
  listAvisos(filtro?: FiltroAvisos): Promise<Aviso[]>;

  /** Últimos movimientos de bodega (bitácora transversal a todas las solicitudes). */
  listActividadLogistica(filtro?: FiltroActividad): Promise<EventoSolicitud[]>;
}
