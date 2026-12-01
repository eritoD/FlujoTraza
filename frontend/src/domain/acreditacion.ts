import { CURSO_IDS } from "./constantes";
import { diasHabiles, sumarDias } from "./fechas";
import type { AreaId, Cargo, ISODate, Ingreso, Preocupacional } from "./types";

/** Anticipación mínima (horas) para pedir un curso a CAEM sin sobrecosto. */
export const ANTICIPACION_CURSOS_HORAS = 48;

export type ResultadoMandante = "pendiente" | "aprobada" | "rechazada";

/** Respuesta del mandante a "¿puede ingresar esta persona?". Se pide en paralelo a la preselección. */
export interface ValidacionMandante {
  resultado: ResultadoMandante;
  fecha?: ISODate;
  nota?: string;
}

/** Documentos mínimos para contratar. */
export const DOCUMENTOS_MINIMOS = [
  { id: "cedula", nombre: "Cédula de identidad" },
  { id: "antecedentes", nombre: "Certificado de antecedentes" },
  { id: "afp_salud", nombre: "Certificados de AFP y salud" },
  { id: "estudios", nombre: "Certificado de estudios" },
  { id: "licencia", nombre: "Licencia de conducir" },
] as const;
export type DocumentoMinimoId = (typeof DOCUMENTOS_MINIMOS)[number]["id"];

/** Fechas que maneja Acreditación frente al mandante. */
export interface FechasMandante {
  enviadoEl?: ISODate;
  respuestaEsperadaEl?: ISODate;
  respuestaEl?: ISODate;
}

/** Faltan menos de 48 h entre pedir el curso y su sesión: genera sobrecosto. */
export function cursoConSobrecosto(pedidoEl: ISODate, sesionEl: ISODate): boolean {
  return sesionEl < sumarDias(pedidoEl, ANTICIPACION_CURSOS_HORAS / 24);
}

/** Documentos mínimos que aún no se han entregado. */
export function documentosPendientes(entregados: readonly DocumentoMinimoId[] = []): DocumentoMinimoId[] {
  return DOCUMENTOS_MINIMOS.map((d) => d.id).filter((id) => !entregados.includes(id));
}

/**
 * Días hábiles perdidos entre que la persona quedó lista para trabajar (cursos y documentos al día)
 * y la respuesta de acreditación del mandante. Sin respuesta aún, se mide hasta `hoy`.
 */
export function tiempoPerdido(
  listoEl: ISODate | null | undefined,
  acreditadoEl: ISODate | null | undefined,
  hoy: ISODate,
  feriados: readonly ISODate[] = [],
): number {
  if (!listoEl) return 0;
  const fin = acreditadoEl ?? hoy;
  return Math.max(0, diasHabiles(listoEl, fin, feriados));
}

export type { Preocupacional };

export type EstadoCaso = "seleccionado" | "confirmado";
export type EstadoFolio = "pendiente" | "en_auditoria" | "observado" | "acreditado";

export interface VentanaFolio {
  id: string;
  mandante: string;
  apertura: string;
  cierre: string;
}

export interface CompromisoArea {
  areaId: AreaId;
  fecha: string;
}

export interface CasoAcreditacion {
  id: string;
  nombre: string;
  rut: string;
  cargo: Cargo;
  proyectoId: string;
  mandante: string;
  estado: EstadoCaso;
  fechaTentativa?: string;
  fechaIngreso?: string;
  ingresoId?: string;
  ventanaId?: string;
  estadoFolio: EstadoFolio;
  /** Validación del mandante y documentos mínimos: se gestionan en paralelo a la preselección. */
  validacionMandante: ValidacionMandante;
  documentosEntregados: DocumentoMinimoId[];
  preocupacional: Preocupacional;
  fechasMandante: FechasMandante;
  /** Día en que quedó lista para trabajar (cursos y expediente al día). */
  listoEl?: ISODate;
  docsCompletosEl?: ISODate;
  expedienteListo?: boolean;
  cancelado?: boolean;
  compromisos: CompromisoArea[];
  motivo?: string;
  historial: { fecha: string; texto: string }[];
}

export interface AvisoAcreditacion {
  id: string;
  casoId: string;
  areaId: AreaId;
  texto: string;
  tipo?: "descarte";
}

export interface DatosAcreditacion {
  casos: CasoAcreditacion[];
  ventanas: VentanaFolio[];
  avisos: AvisoAcreditacion[];
}

export type EventoAcreditacion =
  | { tipo: "seleccionar"; nombre: string; rut: string; cargo: Cargo; proyectoId: string; mandante: string; fechaTentativa?: string }
  | { tipo: "validar_mandante"; id: string; resultado: ResultadoMandante; nota?: string }
  | { tipo: "documento"; id: string; documentoId: DocumentoMinimoId; entregado: boolean }
  | { tipo: "preocupacional"; id: string; resultado: Preocupacional["resultado"]; fecha: string }
  | { tipo: "fechas_mandante"; id: string; respuestaEsperadaEl: string }
  | { tipo: "confirmar"; id: string; fechaIngreso: string }
  | { tipo: "descartar"; id: string; motivo: string }
  | { tipo: "crear_ventana"; mandante: string; apertura: string; cierre: string }
  | { tipo: "vincular_ventana"; id: string; ventanaId: string }
  | { tipo: "compromiso"; id: string; areaId: AreaId; fecha: string }
  | { tipo: "expediente"; id: string; listo: boolean }
  | { tipo: "incidencia"; id: string; areaId: AreaId; motivo: string }
  | { tipo: "cargar"; id: string }
  | { tipo: "resolver"; id: string; resultado: "observado" | "acreditado"; motivo?: string; areaId?: AreaId }
  | { tipo: "reprogramar"; id: string; ventanaId: string; motivo: string };

/** Matriz provisional de la demo. En producción se confirma por perfil y mandante. */
export function cursosPendientesAcreditacion(ingreso?: Pick<Ingreso, "tareas">) {
  return CURSO_IDS.filter((curso) => !ingreso?.tareas[curso].cerradaEl);
}
