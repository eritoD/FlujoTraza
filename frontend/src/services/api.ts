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
 *   v2 (paquete B): se agregaron métodos de RRHH (crear orden, ficha, cerrar tarea, cancelar) y de
 *   Capacitación (sesiones, asistencia, reprogramación). Nada existente cambió.
 */

import type {
  Aviso,
  Catastro,
  CategoriaItem,
  Contexto,
  CursoId,
  DatosFicha,
  EstadoAsistencia,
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
  ModalidadCurso,
  ResumenLogistica,
  SesionCurso,
  SesionCursoId,
  SkuId,
  Solicitud,
  SolicitudDetalle,
  SolicitudId,
  Stock,
  TareaDefId,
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
  /** v2: la tarea espera otra tarea sin cerrar (detalle.bloqueadaPor). Ej.: CAEM práctico sin EPP. */
  | "tarea_bloqueada"
  /** Datos inválidos. En formularios, detalle.campos = { campo: mensaje }. */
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
  /** Líneas de Suite a confirmar. Requieren solicitud registrada y cuenta TI lista. */
  lineaIds: LineaId[];
  /** Fecha de entrega. Por defecto, la fecha de corte. */
  fecha?: ISODate;
}

export interface ImportarEntregasInput extends Actor {
  csv: string;
  /** Ausente: vista previa sin cambios. Presente: aplicar solo estas filas, previa revalidación. */
  confirmarFilas?: number[];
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

/* ---------- v2: RRHH ---------- */

/**
 * Nueva orden de ingreso. Obligatorios: tecnico.nombre, tecnico.rut (válido, sin duplicar un ingreso
 * vigente), tecnico.cargo, proyectoId, diaD (hábil, ≥ hoy). preAviso por defecto = hoy (≤ hoy y ≤ Día D).
 * El resto de la ficha puede quedar pendiente: aparece como dato faltante (domain/rrhh.ts camposFaltantes).
 * Tallas ausentes = null. preocupacional por defecto = { fecha: preAviso, resultado: "aprobado" }.
 */
export interface NuevoIngresoInput {
  tecnico: Pick<DatosFicha, "nombre" | "rut" | "cargo"> & Partial<Omit<DatosFicha, "nombre" | "rut" | "cargo">>;
  proyectoId: ProyectoId;
  diaD: ISODate;
  preAviso?: ISODate;
}

/** Cambios a la ficha: solo los campos presentes. `tallas` se reemplaza completo ({ calzado, ropa }). */
export type CambiosFicha = Partial<DatosFicha>;

export interface CerrarTareaInput extends Actor {
  ingresoId: IngresoId;
  tareaDefId: TareaDefId;
  /** Fecha de cierre (≤ hoy). Por defecto, la fecha de corte. */
  fecha?: ISODate;
}

/* ---------- v2: Capacitación ---------- */

export interface FiltroSesiones {
  /** Sesiones con fecha ≥ desde. */
  desde?: ISODate;
  /** Sesiones con fecha ≤ hasta. */
  hasta?: ISODate;
  cursoId?: CursoId;
  grupoId?: GrupoId;
  /** Solo sesiones donde aparece este técnico (en cualquier estado). */
  ingresoId?: IngresoId;
}

export interface RegistrarAsistenciaInput extends Actor {
  sesionId: SesionCursoId;
  ingresoId: IngresoId;
  /** "reprogramado" no se registra aquí: usar reprogramarCurso. */
  estado: Exclude<EstadoAsistencia, "reprogramado">;
  /** 1,0 a 7,0. */
  nota?: number;
  motivo?: string;
}

/** Mueve a un técnico a otra sesión del mismo curso: una existente o una nueva fecha (se crea o reutiliza). */
export type ReprogramarCursoInput = Actor & {
  ingresoId: IngresoId;
  cursoId: CursoId;
  motivo: string;
} & ({ sesionDestinoId: SesionCursoId; nuevaFecha?: undefined } | { nuevaFecha: ISODate; sesionDestinoId?: undefined });

/** Nueva sesión. Lo omitido toma los valores por defecto del curso (CURSOS en domain/constantes.ts). */
export interface CrearSesionInput extends Actor {
  cursoId: CursoId;
  grupoId: GrupoId;
  fecha: ISODate;
  horaInicio?: string;
  horaFin?: string;
  lugar?: string;
  modalidad?: ModalidadCurso;
  relatorId?: PersonaId;
  /** Persona a cargo (área Capacitación). */
  encargadoId: PersonaId;
  cupo?: number;
  /** Técnicos a inscribir; no deben tener otra inscripción vigente en el curso ni el curso aprobado. */
  ingresoIds?: IngresoId[];
}

/* ------------------------------------------------------------------ */
/* Servicio                                                            */
/* ------------------------------------------------------------------ */

export interface IngresosApi {
  /* ---------- Contexto ---------- */

  /** Datos maestros y fecha de corte. Se carga una vez al iniciar la aplicación. */
  getContexto(): Promise<Contexto>;
  getAcreditacion(): Promise<import("@/domain/acreditacion").DatosAcreditacion>;
  eventoAcreditacion(evento: import("@/domain/acreditacion").EventoAcreditacion & Actor): Promise<import("@/domain/acreditacion").DatosAcreditacion>;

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

  /** Operación heredada; el mock actual no permite modificar inventario. */
  actualizarItems(id: SolicitudId, input: ActualizarItemsInput): Promise<SolicitudDetalle>;

  /** Confirma cuentas Suite. EPP y Herramientas solo se confirman mediante importación. */
  entregarLineas(id: SolicitudId, input: EntregarLineasInput): Promise<SolicitudDetalle>;
  registrarSolicitudSuite(id: SolicitudId, input: Actor & { lineaId: LineaId }): Promise<SolicitudDetalle>;
  registrarAltaSistema(ingresoId: IngresoId, input: Actor): Promise<Ingreso>;
  importarEntregas(input: ImportarEntregasInput): Promise<import("@/domain/importarEntregas").ResultadoEntrega[]>;

  /** Agrega una nota a la bitácora de la solicitud. */
  comentarSolicitud(id: SolicitudId, input: ComentarInput): Promise<SolicitudDetalle>;

  /* ---------- Logística: catastro y stock ---------- */

  /** Necesario vs. stock vs. comprometido por ítem y talla. */
  getCatastro(filtro?: FiltroCatastro): Promise<Catastro>;

  /** Operación heredada; el mock actual no permite ajustar stock. */
  ajustarStock(skuId: SkuId, input: AjustarStockInput): Promise<Stock>;

  /* ---------- Lo que ve la jefatura sobre Logística ---------- */

  /** Indicadores del bloque "Solicitudes a Logística". */
  getResumenLogistica(filtro?: FiltroResumenLogistica): Promise<ResumenLogistica>;

  /** Avisos vigentes, del más grave al menos grave. */
  listAvisos(filtro?: FiltroAvisos): Promise<Aviso[]>;

  /** Últimos movimientos de bodega (bitácora transversal a todas las solicitudes). */
  listActividadLogistica(filtro?: FiltroActividad): Promise<EventoSolicitud[]>;

  /* ---------- v2: RRHH ---------- */

  /**
   * Crea la orden de ingreso: asigna el grupo del Día D (o lo crea), genera las 15 tareas con plazos
   * desde D y responsables por área, agrega las líneas de Logística (EPP, herramientas, Suite) e inscribe
   * al técnico en las sesiones de sus cuatro cursos. Queda en etapa pre-aviso (contrato sin firmar).
   * Lanza validacion con detalle.campos.
   */
  crearIngreso(input: NuevoIngresoInput & Actor): Promise<Ingreso>;

  /**
   * Actualiza la ficha. Si cambian tallas o cargo, recalcula los ítems de sus líneas de Logística no
   * entregadas. Lanza no_encontrado, validacion (detalle.campos) o transicion_invalida (ingreso cancelado).
   */
  actualizarTecnico(ingresoId: IngresoId, cambios: CambiosFicha & Actor): Promise<Ingreso>;

  /**
   * Cierra una tarea que no es de Logística (contrato, asignación, agenda, cuenta, cursos, flota…).
   * Un curso se cierra aprobando su asistencia vigente (fecha = la de la sesión). Lanza tarea_bloqueada,
   * validacion (tarea de Logística, fecha futura o anterior al pre-aviso/Día D) o transicion_invalida
   * (ya cerrada o ingreso cancelado).
   */
  cerrarTarea(input: CerrarTareaInput): Promise<Ingreso>;

  /**
   * Cancela el ingreso: sus tareas quedan anuladas, sus líneas de Logística anuladas (las solicitudes
   * sin otras líneas activas pasan a anulada) y sus asistencias dejan de aparecer en las sesiones.
   * Lanza transicion_invalida (ya cancelado u operativo) o validacion (motivo vacío).
   */
  cancelarIngreso(ingresoId: IngresoId, motivo: string, actor: Actor): Promise<Ingreso>;

  /* ---------- v2: Capacitación ---------- */

  /** Sesiones de curso, en orden de agenda (fecha, hora, curso). */
  listSesiones(filtro?: FiltroSesiones): Promise<SesionCurso[]>;

  /** Una sesión. Lanza no_encontrado. */
  getSesion(id: SesionCursoId): Promise<SesionCurso>;

  /**
   * Registra la asistencia de un técnico inscrito. "aprobado" cierra la tarea del curso con la fecha de
   * la sesión (CAEM práctico exige EPP y CAEM online cerrados → tarea_bloqueada). Pasar de "aprobado" a
   * otro estado reabre la tarea, salvo que otra tarea que depende de ella ya esté cerrada.
   * Lanza no_encontrado, validacion, transicion_invalida, conflicto (otra inscripción vigente), tarea_bloqueada.
   */
  registrarAsistencia(input: RegistrarAsistenciaInput): Promise<SesionCurso>;

  /**
   * Reprograma el curso de un técnico: su asistencia vigente pasa a "reprogramado" y queda inscrito en
   * la sesión destino (fecha ≥ hoy y ≥ Día D). Devuelve la sesión destino.
   * Lanza no_encontrado, validacion, transicion_invalida (curso ya aprobado o ingreso cancelado), conflicto (sin cupo).
   */
  reprogramarCurso(input: ReprogramarCursoInput): Promise<SesionCurso>;

  /** Crea una sesión (y opcionalmente inscribe técnicos). Lanza validacion o conflicto (cupo). */
  crearSesion(input: CrearSesionInput): Promise<SesionCurso>;
}
