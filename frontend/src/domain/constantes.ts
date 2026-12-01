/**
 * Constantes del proceso de ingreso, copiadas del prototipo aprobado (panel-jefatura.html).
 * Los textos visibles y el orden son los del prototipo: no cambiar sin coordinación.
 */
import type {
  AccionSolicitud,
  Area,
  AreaId,
  CampoFicha,
  Cargo,
  CursoId,
  EstadoAsistencia,
  EtapaRrhh,
  ModalidadCurso,
  Rol,
  TallaRopa,
  EstadoIngresoDef,
  EstadoIngresoId,
  EstadoItemSolicitud,
  EstadoLinea,
  EstadoSolicitud,
  EstadoTarea,
  TareaDef,
  TareaDefId,
  TipoSolicitud,
} from "./types";

/* ---------- Áreas ---------- */

export const AREAS: Area[] = [
  { id: "rrhh", nombre: "RRHH", orden: 1 },
  { id: "proyectos", nombre: "Proyectos", orden: 2 },
  { id: "capacitacion", nombre: "Capacitación", orden: 3 },
  { id: "logistica", nombre: "Logística", orden: 4 },
  { id: "ti", nombre: "TI", orden: 5 },
  { id: "flota", nombre: "Flota", orden: 6 },
  { id: "acreditacion", nombre: "Acreditación", orden: 7 },
];

export const AREA_POR_ID: Record<AreaId, Area> = Object.fromEntries(AREAS.map((a) => [a.id, a])) as Record<
  AreaId,
  Area
>;

/* ---------- Tareas (TASKS del prototipo, mismo orden) ---------- */

export const TAREAS: TareaDef[] = [
  { id: "contrato", areaId: "rrhh", nombre: "Firma de contrato", corto: "Contrato", offset: -3, deps: [], esCurso: false },
  { id: "asig", areaId: "proyectos", nombre: "Confirma asignación y Día D", corto: "Asignación", offset: -3, deps: [], esCurso: false },
  { id: "agenda", areaId: "capacitacion", nombre: "Agenda de cursos", corto: "Agenda", offset: -3, deps: [], esCurso: false },
  { id: "achs", areaId: "capacitacion", nombre: "Curso ACHS", corto: "ACHS", offset: 1, deps: [], esCurso: true },
  { id: "caemOn", areaId: "capacitacion", nombre: "CAEM online", corto: "CAEM on.", offset: 2, deps: [], esCurso: true },
  { id: "facil", areaId: "capacitacion", nombre: "Inducción Fácil", corto: "Fácil", offset: 3, deps: [], esCurso: true },
  { id: "caemPr", areaId: "capacitacion", nombre: "CAEM práctico", corto: "CAEM pr.", offset: 4, deps: ["epp", "caemOn"], esCurso: true },
  { id: "epp", areaId: "logistica", nombre: "EPP por talla", corto: "EPP", offset: -1, deps: [], esCurso: false, solicitudTipo: "epp" },
  { id: "suite", areaId: "logistica", nombre: "Cuenta Suite", corto: "Suite", offset: 0, deps: ["cuenta"], esCurso: false, solicitudTipo: "suite" },
  { id: "herr", areaId: "logistica", nombre: "Entrega de herramientas", corto: "Herram.", offset: 5, deps: ["epp", "caemPr"], esCurso: false, solicitudTipo: "herramientas" },
  { id: "cuenta", areaId: "ti", nombre: "Cuenta y correo", corto: "Cuenta", offset: -1, deps: ["contrato"], esCurso: false },
  { id: "cel", areaId: "ti", nombre: "Entrega de celular", corto: "Celular", offset: 5, deps: ["caemPr"], esCurso: false },
  { id: "reserva", areaId: "flota", nombre: "Reserva de camioneta", corto: "Reserva", offset: 2, deps: [], esCurso: false },
  { id: "entrega", areaId: "flota", nombre: "Entrega de camioneta", corto: "Entrega", offset: 5, deps: ["caemPr", "reserva"], esCurso: false },
  { id: "acred", areaId: "acreditacion", nombre: "Acreditación ante mandante", corto: "Acredit.", offset: 5, deps: [], esCurso: false },
];

export const TAREA_POR_ID: Record<TareaDefId, TareaDef> = Object.fromEntries(TAREAS.map((t) => [t.id, t])) as Record<
  TareaDefId,
  TareaDef
>;

/** Orden en que el generador del prototipo simula las tareas (SIM_ORDER). */
export const ORDEN_SIMULACION: TareaDefId[] = [
  "contrato", "asig", "agenda", "epp", "cuenta", "reserva", "acred",
  "achs", "caemOn", "facil", "caemPr", "suite", "herr", "cel", "entrega",
];

/* ---------- Estados de tarea ---------- */

/** Texto del tooltip de la marca (función mark del prototipo). */
export const ETIQUETA_ESTADO_TAREA: Record<EstadoTarea, string> = {
  ok: "Cerrada a tiempo",
  tarde: "Cerrada con atraso",
  porvencer: "Vence hoy o mañana",
  vencida: "Vencida",
  pendiente: "Pendiente",
  bloqueada: "Esperando otra tarea",
  anulada: "Anulada",
};

/* ---------- Estados de ingreso (STATES del prototipo) ---------- */

export const ESTADOS_INGRESO: EstadoIngresoDef[] = [
  { id: "preaviso", nombre: "Pre-aviso", colorVar: "--st1" },
  { id: "contratado", nombre: "Contratado", colorVar: "--st2" },
  { id: "preparacion", nombre: "En preparación", colorVar: "--st3" },
  { id: "induccion", nombre: "En inducción", colorVar: "--st4" },
  { id: "equipamiento", nombre: "Equipamiento", colorVar: "--st5" },
  { id: "operativo", nombre: "Operativo", colorVar: "--st6" },
  { id: "cancelado", nombre: "Cancelado", colorVar: "--st-x" },
];

export const ESTADO_INGRESO_POR_ID: Record<EstadoIngresoId, EstadoIngresoDef> = Object.fromEntries(
  ESTADOS_INGRESO.map((e) => [e.id, e]),
) as Record<EstadoIngresoId, EstadoIngresoDef>;

/** Los seis pasos del recorrido (ficha del técnico). */
export const FLUJO_INGRESO: EstadoIngresoId[] = [
  "preaviso", "contratado", "preparacion", "induccion", "equipamiento", "operativo",
];

/** Opción extra del filtro de estado. */
export const ETIQUETA_FILTRO_RIESGO = "Con tareas vencidas";

/* ---------- Metas y umbrales ---------- */

/** Meta de cumplimiento por área (porcentaje). */
export const META_CUMPLIMIENTO = 90;
export const UMBRAL_EN_RIESGO = 75;
/** Meta de días hábiles a operativo y máximo aceptado. */
export const META_DIAS_OPERATIVO = 5;
export const MAX_DIAS_OPERATIVO = 10;
/** Pre-aviso mínimo en días hábiles. */
export const PREAVISO_MINIMO = 3;

/** Avisos a la jefatura (ARQUITECTURA.md §6). */
export const UMBRAL_POR_VENCER = 1;
export const UMBRAL_SIN_TOMAR_DIAS = 2;
export const UMBRAL_FALTA_STOCK_CRITICO = 2;

/* ---------- Solicitudes de Logística ---------- */

export const TIPOS_SOLICITUD: TipoSolicitud[] = ["epp", "herramientas", "suite"];

export interface TipoSolicitudDef {
  id: TipoSolicitud;
  /** Nombre visible: "EPP", "Herramientas", "Cuenta Suite". */
  nombre: string;
  tareaDefId: TareaDefId;
  /** Concordancia para títulos: "EPP atrasado", "Herramientas atrasadas", "Cuenta Suite atrasada". */
  genero: "m" | "f";
  plural: boolean;
}

export const TIPO_SOLICITUD: Record<TipoSolicitud, TipoSolicitudDef> = {
  epp: { id: "epp", nombre: "EPP", tareaDefId: "epp", genero: "m", plural: false },
  herramientas: { id: "herramientas", nombre: "Herramientas", tareaDefId: "herr", genero: "f", plural: true },
  suite: { id: "suite", nombre: "Cuenta Suite", tareaDefId: "suite", genero: "f", plural: false },
};

export const ETIQUETA_ESTADO_SOLICITUD: Record<EstadoSolicitud, string> = {
  nueva: "Nueva",
  tomada: "Tomada",
  en_preparacion: "En preparación",
  lista: "Lista para entrega",
  entregada: "Entregada",
  anulada: "Anulada",
};

/** Las cinco etapas visibles de una solicitud (sin "anulada"). */
export const ETAPAS_SOLICITUD: EstadoSolicitud[] = ["nueva", "tomada", "en_preparacion", "lista", "entregada"];

export const ESTADOS_SOLICITUD_ABIERTOS: EstadoSolicitud[] = ["nueva", "tomada", "en_preparacion", "lista"];

export const ETIQUETA_ACCION: Record<AccionSolicitud, string> = {
  tomar: "Tomar solicitud",
  liberar: "Liberar",
  iniciar_preparacion: "Empezar a preparar",
  marcar_lista: "Marcar lista para entrega",
  volver_a_preparacion: "Volver a preparación",
  entregar: "Entregar",
};

/** En Suite la entrega se llama "Crear cuentas". */
export const ETIQUETA_ENTREGAR_SUITE = "Crear cuentas";

export const ETIQUETA_ESTADO_LINEA: Record<EstadoLinea, string> = {
  pendiente: "Pendiente",
  lista: "Lista",
  entregada: "Entregada",
  anulada: "Anulada",
};

export const ETIQUETA_ESTADO_ITEM: Record<EstadoItemSolicitud, string> = {
  pendiente: "Pendiente",
  reservado: "Reservado",
  faltante: "Falta stock",
  entregado: "Entregado",
};

/* ------------------------------------------------------------------ */
/* v2: roles, RRHH y Capacitación                                      */
/* ------------------------------------------------------------------ */

/** Área cuyas personas aparecen en "Operando como" para cada rol. null = la vista no opera como persona. */
export const AREA_DE_ROL: Record<Rol, AreaId | null> = {
  jefatura: null,
  rrhh: "rrhh",
  capacitacion: "capacitacion",
  logistica: "logistica",
  acreditacion: "acreditacion",
  ti: "ti",
  flota: "flota",
};

/* ---------- RRHH ---------- */

/** Cargos admitidos en una orden de ingreso (mismo orden que CARGOS del prototipo). */
export const CARGOS_VALIDOS: Cargo[] = ["Técnico instalador", "Técnico de mantención", "Técnico fusionador"];

/** Etapas de la orden de ingreso (domain/rrhh.ts), en el orden del pipeline. */
export const ETAPAS_RRHH: { id: EtapaRrhh; nombre: string; descripcion: string }[] = [
  { id: "preocupacional", nombre: "Preocupacional", descripcion: "Examen preocupacional sin aprobar" },
  { id: "preaviso", nombre: "Pre-aviso", descripcion: "Pre-aviso emitido; falta firmar el contrato" },
  { id: "contrato", nombre: "Contrato firmado", descripcion: "Las áreas preparan el ingreso" },
  { id: "listo_dia_d", nombre: "Listo para Día D", descripcion: "Todo lo previo al Día D está cerrado" },
  { id: "ingresado", nombre: "Ingresado", descripcion: "Ya llegó el Día D" },
  { id: "cancelado", nombre: "Cancelado", descripcion: "El ingreso se canceló" },
];

export const ETIQUETA_ETAPA_RRHH: Record<EtapaRrhh, string> = Object.fromEntries(
  ETAPAS_RRHH.map((e) => [e.id, e.nombre]),
) as Record<EtapaRrhh, string>;

/** Campos obligatorios de la ficha, en orden de formulario, con su etiqueta visible. */
export const CAMPOS_FICHA: { id: CampoFicha; nombre: string }[] = [
  { id: "rut", nombre: "RUT" },
  { id: "telefono", nombre: "Teléfono" },
  { id: "email", nombre: "Correo" },
  { id: "contactoEmergencia", nombre: "Contacto de emergencia" },
  { id: "calzado", nombre: "Talla de calzado" },
  { id: "ropa", nombre: "Talla de ropa" },
];

export const ETIQUETA_CAMPO_FICHA: Record<CampoFicha, string> = Object.fromEntries(
  CAMPOS_FICHA.map((c) => [c.id, c.nombre]),
) as Record<CampoFicha, string>;

/** Tallas válidas en la ficha. */
export const TALLAS_CALZADO_FICHA = [35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47];
export const TALLAS_ROPA_FICHA: TallaRopa[] = ["S", "M", "L", "XL", "XXL"];

/**
 * Talla de un ítem de EPP cuando la ficha aún no la tiene. El ítem queda con SKU "<item>:por-definir",
 * no entra al catastro y no se puede reservar hasta que RRHH registre la talla.
 */
export const TALLA_POR_DEFINIR = "por definir";
export const SUFIJO_SKU_POR_DEFINIR = "por-definir";

/** Meta de anticipación del pre-aviso respecto del Día D, en días hábiles (igual a PREAVISO_MINIMO). */
export const META_ANTICIPACION_PREAVISO = PREAVISO_MINIMO;

/* ---------- Capacitación ---------- */

export interface CursoDef {
  id: CursoId;
  /** "Curso ACHS". */
  nombre: string;
  /** "ACHS". */
  corto: string;
  modalidad: ModalidadCurso;
  horaInicio: string;
  horaFin: string;
  lugar: string;
  cupo: number;
}

/** Los cuatro cursos de la primera semana, en orden de plazo (D+1 … D+4). Valores por defecto de una sesión nueva. */
export const CURSOS: CursoDef[] = [
  { id: "achs", nombre: "Curso ACHS", corto: "ACHS", modalidad: "presencial", horaInicio: "09:00", horaFin: "13:00", lugar: "ACHS · Sede Santiago Centro", cupo: 15 },
  { id: "caemOn", nombre: "CAEM online", corto: "CAEM on.", modalidad: "online", horaInicio: "09:00", horaFin: "12:00", lugar: "Plataforma CAEM (en línea)", cupo: 30 },
  { id: "facil", nombre: "Inducción Fácil", corto: "Fácil", modalidad: "presencial", horaInicio: "14:00", horaFin: "18:00", lugar: "Sala de capacitación · Casa matriz", cupo: 12 },
  { id: "caemPr", nombre: "CAEM práctico", corto: "CAEM pr.", modalidad: "presencial", horaInicio: "09:00", horaFin: "17:00", lugar: "Patio de prácticas · Bodega central", cupo: 12 },
];

export const CURSO_POR_ID: Record<CursoId, CursoDef> = Object.fromEntries(CURSOS.map((c) => [c.id, c])) as Record<
  CursoId,
  CursoDef
>;

export const CURSO_IDS: CursoId[] = CURSOS.map((c) => c.id);

export const ETIQUETA_ESTADO_ASISTENCIA: Record<EstadoAsistencia, string> = {
  inscrito: "Inscrito",
  asistio: "Asistió",
  aprobado: "Aprobado",
  reprobado: "Reprobado",
  ausente: "Ausente",
  reprogramado: "Reprogramado",
};

/** Estados de asistencia "vigentes": a lo más uno por técnico y curso. */
export const ESTADOS_ASISTENCIA_VIGENTES: EstadoAsistencia[] = ["inscrito", "asistio", "aprobado"];
