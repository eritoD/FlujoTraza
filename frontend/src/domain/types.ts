/**
 * Tipos de dominio compartidos por todas las vistas (Jefatura y Logística).
 *
 * Reglas de este archivo:
 * - Solo tipos. Sin lógica, sin constantes con datos (esas viven en domain/constantes.ts).
 * - Es el mismo contrato que entregará el backend real: todo lo que aquí aparece
 *   como "derivado" lo calcula el servidor (hoy, el mock) a la fecha de corte.
 * - Los literales de estado de tarea y de estado de ingreso son los del prototipo
 *   aprobado (panel-jefatura.html). Las clases CSS dependen de ellos: no renombrar.
 * - Archivo congelado tras el paquete 0. Cambios solo vía coordinación.
 *   v2 (paquete B): ficha del técnico (RRHH), sesiones de curso y asistencia (Capacitación),
 *   roles rrhh y capacitacion. Solo se agregaron tipos y campos; nada existente cambió de forma.
 */

/* ------------------------------------------------------------------ */
/* Primitivos                                                          */
/* ------------------------------------------------------------------ */

/** Fecha de calendario sin hora ni zona, formato "YYYY-MM-DD". */
export type ISODate = string;
/** Instante con hora, ISO 8601 ("2026-11-12T09:30:00-03:00"). Solo para bitácora. */
export type ISODateTime = string;

export type Id = string;
export type IngresoId = Id;
export type TecnicoId = Id;
export type ProyectoId = Id;
export type GrupoId = Id;
export type PersonaId = Id;
export type SolicitudId = Id;
export type LineaId = Id;
export type ItemSolicitudId = Id;
export type ItemCatalogoId = Id;
/** Ítem + talla. Formato "<itemCatalogoId>" o "<itemCatalogoId>:<talla>", p. ej. "zapato-seguridad:42". */
export type SkuId = string;
export type AvisoId = Id;
export type EventoId = Id;
export type SesionCursoId = Id;

/** Nivel de semáforo. Coincide con las clases .chip.ok / .warn / .crit / .neutral. */
export type Nivel = "ok" | "warn" | "crit" | "neutral";
/** Semáforo de un ingreso o solicitud. null = no aplica (cerrado, cancelado). */
export type Semaforo = "ok" | "warn" | "crit" | null;

/* ------------------------------------------------------------------ */
/* Organización: áreas, personas, proyectos, grupos                    */
/* ------------------------------------------------------------------ */

export type AreaId =
  | "rrhh"
  | "proyectos"
  | "capacitacion"
  | "logistica"
  | "ti"
  | "flota"
  | "acreditacion";

export interface Area {
  id: AreaId;
  /** Texto visible, igual al prototipo: "RRHH", "Proyectos", "Capacitación", "Logística", "TI", "Flota", "Acreditación". */
  nombre: string;
  /** Orden de columnas en la matriz y en los gráficos. */
  orden: number;
}

export interface Persona {
  id: PersonaId;
  nombre: string;
  areaId: AreaId;
  /**
   * true para el responsable genérico "Jefatura de proyecto" que usa el prototipo
   * en las tareas del área Proyectos (el recordatorio lo saluda como "equipo").
   */
  generica?: boolean;
}

export interface Proyecto {
  id: ProyectoId;
  nombre: string;
  /** Jefe/a de proyecto: es quien "pide" las solicitudes a Logística y recibe los avisos. */
  jefaturaId: PersonaId;
  /** Encargado/a de bodega que atiende por defecto las solicitudes del proyecto. */
  bodegaResponsableId: PersonaId;
}

export type Cargo =
  | "Técnico instalador"
  | "Técnico de mantención"
  | "Técnico fusionador";

/** Grupo de ingreso (cohorte): técnicos que comparten el mismo Día D. */
export interface Grupo {
  id: GrupoId;
  /** "Ingreso 16 nov". */
  nombre: string;
  diaD: ISODate;
}

/* ------------------------------------------------------------------ */
/* Definición del proceso: tareas y estados                            */
/* ------------------------------------------------------------------ */

/** Identificadores de tarea del prototipo. */
export type TareaDefId =
  | "contrato"
  | "asig"
  | "agenda"
  | "achs"
  | "caemOn"
  | "facil"
  | "caemPr"
  | "epp"
  | "suite"
  | "herr"
  | "cuenta"
  | "cel"
  | "reserva"
  | "entrega"
  | "acred";

/** Plantilla de tarea: qué se hace, quién, y cuándo respecto del Día D. */
export interface TareaDef {
  id: TareaDefId;
  areaId: AreaId;
  nombre: string;
  /** Etiqueta de columna en la matriz ("CAEM pr."). */
  corto: string;
  /** Plazo en días hábiles respecto del Día D (negativo = antes). */
  offset: number;
  /** Tareas que deben estar cerradas antes de poder cerrar esta. */
  deps: TareaDefId[];
  /** Curso de capacitación: no puede cerrarse antes del Día D. */
  esCurso: boolean;
  /** Si la tarea se cumple a través de una solicitud de Logística, de qué tipo. */
  solicitudTipo?: TipoSolicitud;
}

/**
 * Estado de una tarea a la fecha de corte (literales del prototipo).
 * ok = cerrada a tiempo · tarde = cerrada con atraso · porvencer = vence hoy o mañana ·
 * vencida = plazo superado sin cerrar · pendiente = en plazo · bloqueada = espera otra tarea ·
 * anulada = ingreso cancelado.
 */
export type EstadoTarea =
  | "ok"
  | "tarde"
  | "porvencer"
  | "vencida"
  | "pendiente"
  | "bloqueada"
  | "anulada";

export interface TareaIngreso {
  defId: TareaDefId;
  areaId: AreaId;
  responsableId: PersonaId;
  /** Fecha límite = Día D + offset en días hábiles. */
  plazo: ISODate;
  /** Fecha de cierre real; null si sigue abierta o está anulada. */
  cerradaEl: ISODate | null;
  /* --- derivado a la fecha de corte --- */
  estado: EstadoTarea;
  /** Días hábiles de atraso (0 si no hay). Para "bloqueada": plazo superado por dependencia. */
  atraso: number;
  /** Dependencias aún no cerradas. Vacío si no está bloqueada. */
  bloqueadaPor: TareaDefId[];
  /** Solo tareas de Logística: solicitud y línea que la cumplen. */
  solicitudId?: SolicitudId;
  lineaId?: LineaId;
  /**
   * Solo tarea "suite": fecha en que se REGISTRÓ la solicitud de Suite del técnico. Es un hito distinto de
   * cerradaEl (cuenta Suite creada/confirmada). Solicitar no habilita la asignación ni la entrega de EPP.
   */
  solicitadaEl?: ISODate | null;
  solicitadaPorId?: PersonaId | null;
  /** Solo tarea "cuenta": alta en sistema, independiente del cierre que acredita el correo. */
  altaSistemaEl?: ISODate | null;
  altaSistemaPorId?: PersonaId | null;
}

/** Ciclo de vida del ingreso (literales del prototipo). */
export type EstadoIngresoId =
  | "preaviso"
  | "contratado"
  | "preparacion"
  | "induccion"
  | "equipamiento"
  | "operativo"
  | "cancelado";

export interface EstadoIngresoDef {
  id: EstadoIngresoId;
  nombre: string;
  /** Variable CSS de la rampa ordinal: "--st1" … "--st6", "--st-x". */
  colorVar: string;
}

/* ------------------------------------------------------------------ */
/* Técnico e ingreso                                                   */
/* ------------------------------------------------------------------ */

export type TallaRopa = "S" | "M" | "L" | "XL" | "XXL";

/**
 * Tallas del técnico. null = RRHH aún no la registra: la ficha queda con dato faltante y los ítems
 * de EPP que dependen de esa talla quedan "por definir" (ver TALLA_POR_DEFINIR en constantes.ts).
 */
export interface Tallas {
  /** Número de calzado chileno, p. ej. 42. */
  calzado: number | null;
  ropa: TallaRopa | null;
}

export interface ContactoEmergencia {
  nombre: string;
  telefono: string;
}

export type ResultadoPreocupacional = "aprobado" | "pendiente" | "rechazado";

/** Examen preocupacional. Su aprobación dispara el pre-aviso. */
export interface Preocupacional {
  fecha: ISODate;
  resultado: ResultadoPreocupacional;
}

/**
 * Datos de ficha del técnico que mantiene RRHH (todo lo de Tecnico salvo el id).
 * Texto vacío ("") en rut, telefono o email = dato faltante.
 */
export interface DatosFicha {
  nombre: string;
  cargo: Cargo;
  /** RUT chileno normalizado "12.345.678-5" (dígito verificador en mayúscula, "K"). */
  rut: string;
  /** "+56 9 1234 5678". */
  telefono: string;
  email: string;
  fechaNacimiento?: ISODate;
  direccion?: string;
  comuna?: string;
  contactoEmergencia?: ContactoEmergencia;
  licenciaClaseB: boolean;
  preocupacional: Preocupacional;
  /** Ajuste al prototipo: necesario para pedir EPP por talla. */
  tallas: Tallas;
}

export interface Tecnico extends DatosFicha {
  id: TecnicoId;
}

/** Campo obligatorio de la ficha que puede faltar (alertas de RRHH). */
export type CampoFicha = "rut" | "telefono" | "email" | "contactoEmergencia" | "calzado" | "ropa";

/** Indicadores derivados de un ingreso a la fecha de corte (función derive() del prototipo). */
export interface ResumenIngreso {
  nVencidas: number;
  nPorVencer: number;
  /** Tareas bloqueadas con plazo ya superado. */
  nBloqueadasAtrasadas: number;
  /** Mayor atraso entre las tareas vencidas, en días hábiles. */
  maxAtraso: number;
  nCerradas: number;
  nTareas: number;
  /** 0–100. */
  avance: number;
  /** Días hábiles desde el Día D hasta la fecha de corte (negativo = aún no ingresa). */
  dia: number;
  semaforo: Semaforo;
  /** Solo si estado = operativo. */
  fechaOperativo: ISODate | null;
  /** Días hábiles desde el Día D hasta quedar operativo. */
  diasAOperativo: number | null;
}

/**
 * Caso de ingreso de un técnico. Equivale al objeto "tech" del prototipo.
 * Es la raíz del modelo: las solicitudes de Logística se derivan de aquí.
 */
export interface Ingreso {
  id: IngresoId;
  tecnico: Tecnico;
  proyectoId: ProyectoId;
  grupoId: GrupoId;
  diaD: ISODate;
  /** Fecha del pre-aviso (preocupacional aprobado). */
  preAviso: ISODate;
  cancelado: boolean;
  motivoCancelacion?: string;
  estado: EstadoIngresoId;
  tareas: Record<TareaDefId, TareaIngreso>;
  resumen: ResumenIngreso;
}

/* ------------------------------------------------------------------ */
/* Logística: catálogo, dotación y stock                               */
/* ------------------------------------------------------------------ */

export type TipoSolicitud = "epp" | "herramientas" | "suite";

export type CategoriaItem = "epp" | "herramienta" | "cuenta";

/** Cómo se talla un ítem. "ninguna" = talla única. */
export type TipoTalla = "ninguna" | "calzado" | "ropa";

export interface ItemCatalogo {
  id: ItemCatalogoId;
  nombre: string;
  categoria: CategoriaItem;
  tipoTalla: TipoTalla;
  /** "unidad", "par", "set", "cuenta". */
  unidad: string;
  /** false para lo que no pasa por bodega (cuenta Suite): no entra al catastro. */
  controlaStock: boolean;
}

/** Qué se entrega a un técnico según su cargo y/o proyecto. null = aplica a todos. */
export interface PlantillaDotacion {
  id: Id;
  tipo: TipoSolicitud;
  cargo: Cargo | null;
  proyectoId: ProyectoId | null;
  items: { itemId: ItemCatalogoId; cantidad: number }[];
}

/** Existencias de un SKU en bodega. */
export interface Stock {
  skuId: SkuId;
  itemId: ItemCatalogoId;
  talla: string | null;
  /** Unidades físicas en bodega, incluidas las ya apartadas. */
  enBodega: number;
  /** Unidades con orden de compra en curso, aún no recibidas. */
  enCompra: number;
  actualizadoEl: ISODate;
}

/* ------------------------------------------------------------------ */
/* Logística: solicitudes                                              */
/* ------------------------------------------------------------------ */

/**
 * Etapas de una solicitud.
 * nueva → tomada → en_preparacion → lista → entregada.  anulada = todos sus técnicos cancelaron.
 */
export type EstadoSolicitud =
  | "nueva"
  | "tomada"
  | "en_preparacion"
  | "lista"
  | "entregada"
  | "anulada";

/** unitaria = un técnico · grupal = varios técnicos del mismo grupo y proyecto. */
export type ModalidadSolicitud = "unitaria" | "grupal";

/** Estado de un ítem dentro de una línea. */
export type EstadoItemSolicitud =
  | "pendiente" /* aún no se revisa en bodega */
  | "reservado" /* apartado para el técnico (cuenta como comprometido) */
  | "faltante" /* bodega declaró que no hay stock: requiere compra */
  | "entregado";

export interface ItemSolicitud {
  id: ItemSolicitudId;
  itemId: ItemCatalogoId;
  skuId: SkuId;
  /** Talla ya resuelta para el técnico ("42", "L") o null si es talla única. */
  talla: string | null;
  cantidad: number;
  estado: EstadoItemSolicitud;
  /** Observación de bodega al marcar faltante ("llega el 18 nov"). */
  nota?: string;
}

/** pendiente → lista (todo reservado) → entregada. anulada = el técnico canceló. */
export type EstadoLinea = "pendiente" | "lista" | "entregada" | "anulada";

/** Línea de solicitud: lo que se entrega a UN técnico. */
export interface LineaSolicitud {
  id: LineaId;
  solicitudId: SolicitudId;
  ingresoId: IngresoId;
  /** Copia de los datos del técnico para mostrar sin otra consulta. */
  tecnico: Tecnico;
  /** Tarea del ingreso que esta línea cierra al entregarse (epp | herr | suite). */
  tareaDefId: TareaDefId;
  estado: EstadoLinea;
  items: ItemSolicitud[];
  /**
   * Tareas de otras áreas que impiden ENTREGAR la línea (p. ej. Suite espera "cuenta" de TI,
   * herramientas esperan "caemPr"). Se puede preparar igual.
   */
  bloqueadaPor: TareaDefId[];
  /**
   * Tareas e hitos que impiden confirmar Suite o asignar/entregar materiales. No bloquean la
   * preparación ni la consulta de dotación.
   */
  bloqueos: MotivoBloqueo[];
  /** Última entrega parcial confirmada. No cierra la tarea. */
  entregaParcialEl?: ISODate | null;
  entregadaEl: ISODate | null;
  entregadaPorId: PersonaId | null;
}

/** Motivo por el que un frente (Suite / EPP / herramientas) de un técnico no puede avanzar. */
export interface MotivoBloqueo {
  tipo: "tarea" | "solicitud_suite" | "alta_sistema" | "suite_confirmada";
  tareaDefId?: TareaDefId;
  /** Frase lista para mostrar: "Falta registrar la solicitud de Suite". */
  texto: string;
}

/** Tiempo restante y semáforo de una solicitud a la fecha de corte. */
export interface PlazoSolicitud {
  /** Fecha límite = Día D + offset de la tarea asociada. */
  fecha: ISODate;
  /** Offset respecto del Día D, para mostrar "D−1", "D+5". */
  offset: number;
  /** Días hábiles desde hoy hasta el plazo. Negativo = atrasada. */
  diasRestantes: number;
  /** Días hábiles de atraso si está abierta y vencida; si no, 0. */
  atraso: number;
  semaforo: Semaforo;
  /** Texto listo para mostrar: "Quedan 3 días hábiles", "Vence hoy", "Atrasada 2 días", "Entregada 11 nov". */
  texto: string;
}

export interface ContadoresSolicitud {
  /** Líneas no anuladas. */
  lineas: number;
  lineasEntregadas: number;
  lineasListas: number;
  /** Líneas pendientes cuya entrega espera a otra área. */
  lineasBloqueadas: number;
  /** Suma de cantidades de todos los ítems de líneas no anuladas. */
  unidades: number;
  /** Ítems en estado "faltante". */
  itemsFaltantes: number;
}

/**
 * Solicitud a Logística. Se genera sola a partir de los ingresos:
 * una por (grupo de ingreso, proyecto, tipo). Si agrupa un solo técnico es unitaria.
 */
export interface Solicitud {
  id: SolicitudId;
  /** Correlativo legible: "SOL-0042". */
  folio: string;
  tipo: TipoSolicitud;
  modalidad: ModalidadSolicitud;
  /** Tarea de Logística que esta solicitud cumple (epp | herr | suite). */
  tareaDefId: TareaDefId;
  proyectoId: ProyectoId;
  grupoId: GrupoId;
  diaD: ISODate;
  /** Quién la pide: jefatura del proyecto. */
  solicitanteId: PersonaId;
  /** Fecha en que entró a la bandeja (pre-aviso más temprano de sus técnicos). */
  creadaEl: ISODate;
  estado: EstadoSolicitud;
  /** Quién la tomó. null mientras está "nueva". */
  responsableId: PersonaId | null;
  tomadaEl: ISODate | null;
  cerradaEl: ISODate | null;
  /* --- derivado a la fecha de corte --- */
  plazo: PlazoSolicitud;
  /** Marca transversal "Falta stock / requiere compra": hay ítems declarados faltantes. */
  faltaStock: boolean;
  /** Todas las líneas pendientes esperan a otra área: no se le imputa atraso a Logística. */
  enEspera: boolean;
  contadores: ContadoresSolicitud;
  /** Resumen de una línea de lo que se pide: "EPP para 4 técnicos · 24 unidades". */
  descripcion: string;
  lineas: LineaSolicitud[];
}

/** Acción que la interfaz puede ofrecer sobre una solicitud en su estado actual. */
export type AccionSolicitud =
  | "tomar"
  | "liberar"
  | "iniciar_preparacion"
  | "marcar_lista"
  | "volver_a_preparacion"
  | "entregar";

export type TipoEventoSolicitud =
  | "creada"
  | "linea_agregada"
  | "linea_anulada"
  | "tomada"
  | "liberada"
  | "estado_cambiado"
  | "item_reservado"
  | "faltante_marcado"
  | "faltante_resuelto"
  | "linea_entregada"
  /** v2: RRHH cambió tallas o cargo y se recalcularon los ítems de la línea. */
  | "linea_actualizada"
  | "comentario";

/** Entrada de bitácora de una solicitud. Inmutable. */
export interface EventoSolicitud {
  id: EventoId;
  solicitudId: SolicitudId;
  tipo: TipoEventoSolicitud;
  fecha: ISODateTime;
  /** null = generado por el sistema. */
  autorId: PersonaId | null;
  /** Frase completa lista para mostrar: "Jorge Muñoz tomó la solicitud". */
  texto: string;
  estadoAnterior?: EstadoSolicitud;
  estadoNuevo?: EstadoSolicitud;
  lineaId?: LineaId;
  itemSolicitudId?: ItemSolicitudId;
}

export interface SolicitudDetalle extends Solicitud {
  historial: EventoSolicitud[];
  accionesDisponibles: AccionSolicitud[];
}

/* ------------------------------------------------------------------ */
/* Logística: catastro                                                 */
/* ------------------------------------------------------------------ */

/** Quién necesita un SKU (para abrir el detalle de una fila del catastro). */
export interface DemandaSku {
  solicitudId: SolicitudId;
  folio: string;
  proyectoId: ProyectoId;
  grupoId: GrupoId;
  plazo: ISODate;
  cantidad: number;
  tecnicos: string[];
}

/**
 * Fila del catastro: un ítem en una talla.
 * disponible = enBodega − comprometido
 * faltante   = max(0, necesario − enBodega)
 * aComprar   = max(0, faltante − enCompra)
 */
export interface FilaCatastro {
  skuId: SkuId;
  itemId: ItemCatalogoId;
  nombre: string;
  categoria: CategoriaItem;
  talla: string | null;
  unidad: string;
  /** Unidades pedidas en solicitudes abiertas y aún no entregadas. */
  necesario: number;
  /** Parte de lo necesario que ya está apartada (ítems "reservado"). */
  comprometido: number;
  enBodega: number;
  disponible: number;
  faltante: number;
  enCompra: number;
  aComprar: number;
  /** Bodega declaró faltante en al menos una solicitud, aunque el cálculo no lo muestre. */
  faltanteDeclarado: boolean;
  /** Plazo más cercano entre las solicitudes que lo piden. */
  primerPlazo: ISODate | null;
  nivel: Nivel;
  demanda: DemandaSku[];
}

export interface Catastro {
  corte: ISODate;
  filas: FilaCatastro[];
  totales: {
    skus: number;
    skusConFaltante: number;
    unidadesNecesarias: number;
    unidadesFaltantes: number;
    unidadesAComprar: number;
  };
}

/* ------------------------------------------------------------------ */
/* Avisos a la jefatura                                                */
/* ------------------------------------------------------------------ */

export type TipoAviso =
  | "solicitud_sin_tomar"
  | "solicitud_por_vencer"
  | "solicitud_atrasada"
  | "falta_stock"
  | "epp_en_riesgo_caem";

/**
 * Aviso: condición vigente que requiere atención. Se deriva del estado actual
 * (no se almacena) y desaparece solo cuando la condición se resuelve.
 * El id es estable: "<tipo>:<solicitudId>".
 */
export interface Aviso {
  id: AvisoId;
  tipo: TipoAviso;
  nivel: "warn" | "crit";
  /** "EPP sin tomar a 1 día del plazo". */
  titulo: string;
  /** "Ingreso 16 nov · FTTH Región Norte · 3 técnicos · límite 13 nov". */
  detalle: string;
  /** Fecha desde la que la condición está vigente. */
  desde: ISODate;
  solicitudId: SolicitudId;
  folio: string;
  proyectoId: ProyectoId;
  grupoId: GrupoId;
  /** Técnicos afectados, para cruzar con los filtros de la jefatura. */
  ingresoIds: IngresoId[];
}

/** Indicadores del bloque "Solicitudes a Logística" en la vista de jefatura. */
export interface ResumenLogistica {
  abiertas: number;
  sinTomar: number;
  atrasadas: number;
  porVencer: number;
  conFaltaStock: number;
  enEspera: number;
  /** Unidades que hay que comprar según el catastro, acotado a los filtros. */
  unidadesAComprar: number;
  porEstado: Record<EstadoSolicitud, number>;
}

/* ------------------------------------------------------------------ */
/* Contexto y sesión                                                   */
/* ------------------------------------------------------------------ */

/** Datos maestros que la aplicación carga una vez al iniciar. */
export interface Contexto {
  /** Fecha de corte. Todos los estados derivados se calculan contra ella. */
  hoy: ISODate;
  /** true mientras el origen es el mock: muestra la etiqueta "Datos de ejemplo". */
  datosDeEjemplo: boolean;
  areas: Area[];
  tareas: TareaDef[];
  estadosIngreso: EstadoIngresoDef[];
  proyectos: Proyecto[];
  grupos: Grupo[];
  personas: Persona[];
  catalogo: ItemCatalogo[];
  dotaciones: PlantillaDotacion[];
  /** Feriados a excluir del cálculo de días hábiles. Vacío en el mock (igual que el prototipo). */
  feriados: ISODate[];
}

/** Vista con la que se opera. Cada una tiene su portada y su persona por defecto. */
export type Rol = "jefatura" | "logistica" | "rrhh" | "capacitacion" | "acreditacion" | "ti" | "flota";

/** Sesión local (sin autenticación en esta etapa). */
export interface Sesion {
  rol: Rol;
  /** Persona con la que se opera: la que queda registrada al tomar o entregar. */
  personaId: PersonaId;
}

/* ------------------------------------------------------------------ */
/* Filtros de la vista de jefatura (estado de UI compartido)           */
/* ------------------------------------------------------------------ */

export interface FiltrosJefatura {
  proyectoId: ProyectoId | "";
  grupoId: GrupoId | "";
  /** "riesgo" = con tareas vencidas (opción extra del prototipo). */
  estado: EstadoIngresoId | "riesgo" | "";
  /** Área con tareas vencidas o por vencer. */
  areaId: AreaId | "";
  q: string;
}

/* ------------------------------------------------------------------ */
/* RRHH: etapas de la orden de ingreso                                 */
/* ------------------------------------------------------------------ */

/**
 * Etapa de la orden de ingreso desde la mirada de RRHH (domain/rrhh.ts → etapaRrhh), en orden:
 * preocupacional = examen sin aprobar · preaviso = pre-aviso emitido, falta firmar contrato ·
 * contrato = contrato firmado, las áreas aún preparan (quedan tareas con plazo ≤ D abiertas) ·
 * listo_dia_d = todo lo previo al Día D cerrado · ingresado = llegó el Día D · cancelado.
 */
export type EtapaRrhh = "preocupacional" | "preaviso" | "contrato" | "listo_dia_d" | "ingresado" | "cancelado";

/* ------------------------------------------------------------------ */
/* Capacitación: sesiones de curso y asistencia                        */
/* ------------------------------------------------------------------ */

/** Tareas de Capacitación que son cursos con sesión (esCurso = true). */
export type CursoId = Extract<TareaDefId, "achs" | "caemOn" | "facil" | "caemPr">;

export type ModalidadCurso = "presencial" | "online";

/**
 * Asistencia de un técnico a una sesión.
 * inscrito = citado, aún sin registrar · asistio = asistió, sin resultado · aprobado = cierra la tarea del
 * curso con la fecha de la sesión · reprobado / ausente = debe reprogramarse · reprogramado = se movió a
 * otra sesión (ver reprogramadaA).
 * "Vigente" = inscrito | asistio | aprobado: a lo más una por técnico y curso entre todas las sesiones.
 */
export type EstadoAsistencia = "inscrito" | "asistio" | "aprobado" | "reprobado" | "ausente" | "reprogramado";

export interface AsistenciaCurso {
  ingresoId: IngresoId;
  estado: EstadoAsistencia;
  /** Se pidió con menos de 48 h de anticipación: CAEM cobra sobrecosto. */
  sobrecosto?: boolean;
  /** Nota chilena 1,0–7,0 (opcional). */
  nota?: number;
  /** Motivo de ausencia, reprobación o reprogramación. */
  motivo?: string;
  /** Solo en "reprogramado": sesión a la que se movió. */
  reprogramadaA?: SesionCursoId;
}

/**
 * Sesión de un curso para un grupo de ingreso. Los técnicos de ingresos cancelados no aparecen en
 * `inscritos` (sus asistencias quedan excluidas, igual que sus tareas quedan anuladas).
 */
export interface SesionCurso {
  id: SesionCursoId;
  cursoId: CursoId;
  /** Grupo para el que se programó (puede recibir técnicos reprogramados de otros grupos). */
  grupoId: GrupoId;
  fecha: ISODate;
  /** "09:00". */
  horaInicio: string;
  horaFin: string;
  lugar: string;
  modalidad: ModalidadCurso;
  /** Relator interno; sin valor = relator externo (p. ej. ACHS) o curso en línea. */
  relatorId?: PersonaId;
  /** Persona a cargo de los técnicos (Capacitación). */
  encargadoId: PersonaId;
  cupo: number;
  inscritos: AsistenciaCurso[];
}
