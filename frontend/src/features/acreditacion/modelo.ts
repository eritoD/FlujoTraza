import {
  DOCUMENTOS_MINIMOS, documentosPendientes, tiempoPerdido,
  type CasoAcreditacion, type CompromisoArea, type ResultadoMandante, type VentanaFolio,
} from "@/domain/acreditacion";
import { AREAS, CURSOS } from "@/domain/constantes";
import { crearFecha, diasHabiles, esFechaValida, fmt, sumarDias } from "@/domain/fechas";
import type { Ingreso, Nivel } from "@/domain/types";

export const ESTADO_FOLIO = {
  pendiente: { texto: "Folio pendiente", nivel: "neutral" },
  en_auditoria: { texto: "En auditoría", nivel: "neutral" },
  observado: { texto: "Observado", nivel: "warn" },
  acreditado: { texto: "Acreditado", nivel: "ok" },
} satisfies Record<CasoAcreditacion["estadoFolio"], { texto: string; nivel: Nivel }>;

export const ESTADO_VENTANA = {
  futura: { texto: "Por abrir", nivel: "neutral" },
  abierta: { texto: "Abierta", nivel: "ok" },
  cerrada: { texto: "Cerrada", nivel: "neutral" },
} as const;

export const AREAS_COMPROMISO = AREAS.filter((area) => area.id !== "acreditacion");

export function fechaVisible(fecha: string): string {
  const dia = fecha.slice(0, 10);
  return esFechaValida(dia) ? `${fmt(dia)} ${dia.slice(0, 4)}` : fecha;
}

export function estadoVentana(ventana: VentanaFolio, hoy: string) {
  if (hoy < ventana.apertura) return "futura";
  if (hoy > ventana.cierre) return "cerrada";
  return "abierta";
}

export function claveMandante(mandante: string): string {
  return mandante.trim().toLocaleLowerCase("es-CL");
}

export function ordenarVentanas(ventanas: readonly VentanaFolio[]): VentanaFolio[] {
  return [...ventanas].sort((a, b) => a.apertura.localeCompare(b.apertura) || a.cierre.localeCompare(b.cierre) || a.mandante.localeCompare(b.mandante));
}

/** Una ventana que empezó el mes anterior se sigue mostrando mientras toque el mes. */
export function ventanasDelMes(ventanas: readonly VentanaFolio[], mes: string): VentanaFolio[] {
  const inicio = `${mes}-01`;
  if (!esFechaValida(inicio)) return ordenarVentanas(ventanas);
  const [anio, nMes] = mes.split("-").map(Number);
  const fin = sumarDias(crearFecha(anio, nMes + 1, 1), -1);
  return ordenarVentanas(ventanas.filter((v) => v.apertura <= fin && v.cierre >= inicio));
}

export function ventanasDelCaso(caso: CasoAcreditacion, ventanas: readonly VentanaFolio[]) {
  return ordenarVentanas(ventanas.filter((v) => claveMandante(v.mandante) === claveMandante(caso.mandante)));
}

export function superaCierre(fecha: string, ventana?: VentanaFolio): boolean {
  return !!ventana && esFechaValida(fecha) && fecha > ventana.cierre;
}

export function compromisosFueraDeVentana(compromisos: readonly CompromisoArea[], ventana?: VentanaFolio) {
  return compromisos.filter((c) => superaCierre(c.fecha, ventana));
}

export function cursosDeIngreso(ingreso?: Pick<Ingreso, "tareas">) {
  return CURSOS.map(({ id, nombre }) => ({ id, nombre, cierre: ingreso?.tareas[id]?.cerradaEl ?? null }));
}

export function accionesDeCaso(caso: CasoAcreditacion, ingreso?: Pick<Ingreso, "cancelado">) {
  const confirmado = caso.estado === "confirmado";
  const vigente = !caso.cancelado && !ingreso?.cancelado;
  const editable = vigente && (caso.estadoFolio === "pendiente" || caso.estadoFolio === "observado");
  return {
    confirmar: editable && !confirmado,
    descartar: vigente && !confirmado && !caso.ingresoId,
    vincular: editable && !caso.ventanaId,
    comprometer: editable,
    expediente: editable,
    incidencia: editable,
    cargar: editable && confirmado,
    resolver: vigente && caso.estadoFolio === "en_auditoria",
    reprogramar: editable && !!caso.ventanaId,
  };
}

/** Expone razones concretas en vez de un botón deshabilitado sin explicación. */
export function bloqueosDeCarga(
  caso: CasoAcreditacion,
  ventana: VentanaFolio | undefined,
  hoy: string,
  ingreso?: Pick<Ingreso, "tareas" | "cancelado">,
): string[] {
  const bloqueos: string[] = [];
  if (!caso.expedienteListo) bloqueos.push("Falta confirmar que el expediente está completo.");
  if (!ingreso) {
    bloqueos.push("Falta verificar las tareas de Capacitación del ingreso.");
  } else if (ingreso.cancelado) {
    bloqueos.push("El ingreso de RRHH está cancelado.");
  } else if (cursosDeIngreso(ingreso).some((curso) => !curso.cierre)) {
    bloqueos.push("Falta cerrar uno o más de los cuatro cursos requeridos en la demo.");
  }
  if (!ventana) {
    bloqueos.push("Falta vincular una ventana de folio.");
  } else {
    const estado = estadoVentana(ventana, hoy);
    if (estado === "futura") bloqueos.push(`La ventana abre el ${fechaVisible(ventana.apertura)}.`);
    if (estado === "cerrada") bloqueos.push(`La ventana cerró el ${fechaVisible(ventana.cierre)}.`);
  }
  return bloqueos;
}

/* ---------- Recorrido del caso ---------- */

export type EstadoPaso = "hecho" | "actual" | "espera" | "alerta";
export interface PasoCaso {
  id: "mandante" | "documentos" | "preocupacional" | "fecha" | "cursos" | "carga" | "respuesta";
  nombre: string;
  estado: EstadoPaso;
  detalle: string;
}

export const resultadoMandante = (c: CasoAcreditacion): ResultadoMandante => c.validacionMandante?.resultado ?? "pendiente";
export const resultadoPreocupacional = (c: CasoAcreditacion) => c.preocupacional?.resultado ?? "pendiente";
export const docsEntregados = (c: CasoAcreditacion) => DOCUMENTOS_MINIMOS.length - documentosPendientes(c.documentosEntregados ?? []).length;

/** Los siete pasos del flujo, en el orden en que los vive la persona. */
export function pasosDeCaso(caso: CasoAcreditacion, ingreso?: Pick<Ingreso, "tareas">): PasoCaso[] {
  const mandante = resultadoMandante(caso);
  const preo = resultadoPreocupacional(caso);
  const docs = docsEntregados(caso);
  const docsOk = docs === DOCUMENTOS_MINIMOS.length;
  const confirmado = caso.estado === "confirmado";
  const cursos = cursosDeIngreso(ingreso);
  const cursosOk = confirmado && !!ingreso && cursos.every((c) => c.cierre);
  const cerrados = cursos.filter((c) => c.cierre).length;
  const previos = mandante === "aprobada" && preo === "aprobado";
  const enviado = caso.estadoFolio !== "pendiente";

  return [
    { id: "mandante", nombre: "Mandante", estado: mandante === "aprobada" ? "hecho" : mandante === "rechazada" ? "alerta" : "actual",
      detalle: mandante === "aprobada" ? "Aprobada" : mandante === "rechazada" ? "Rechazada" : "Esperando respuesta" },
    { id: "documentos", nombre: "Documentos", estado: docsOk ? "hecho" : "actual", detalle: `${docs} de ${DOCUMENTOS_MINIMOS.length} recibidos` },
    { id: "preocupacional", nombre: "Preocupacional", estado: preo === "aprobado" ? "hecho" : preo === "rechazado" ? "alerta" : "actual",
      detalle: preo === "aprobado" ? "Aprobado" : preo === "rechazado" ? "Rechazado" : "Pendiente" },
    { id: "fecha", nombre: "Fecha de ingreso", estado: confirmado ? "hecho" : previos ? "actual" : "espera",
      detalle: confirmado ? fechaVisible(caso.fechaIngreso ?? "") : previos ? "Lista para confirmar" : "Espera mandante y preocupacional" },
    { id: "cursos", nombre: "Cursos", estado: cursosOk ? "hecho" : confirmado ? "actual" : "espera",
      detalle: confirmado ? `${cerrados} de ${cursos.length} cerrados` : "Parten con la fecha de ingreso" },
    { id: "carga", nombre: "Carga al mandante", estado: enviado ? (caso.estadoFolio === "observado" ? "alerta" : "hecho") : cursosOk && docsOk ? "actual" : "espera",
      detalle: caso.fechasMandante?.enviadoEl ? `Enviado ${fechaVisible(caso.fechasMandante.enviadoEl)}` : cursosOk && docsOk ? "Lista para cargar" : "Faltan cursos o documentos" },
    { id: "respuesta", nombre: "Respuesta", estado: caso.estadoFolio === "acreditado" ? "hecho" : caso.estadoFolio === "observado" ? "alerta" : caso.estadoFolio === "en_auditoria" ? "actual" : "espera",
      detalle: caso.estadoFolio === "acreditado" ? "Acreditado" : caso.estadoFolio === "observado" ? "Observado" : caso.estadoFolio === "en_auditoria" ? "En auditoría" : "Sin enviar" },
  ];
}

export interface SiguientePaso { titulo: string; detalle: string; nivel: Nivel }

/** Qué debe hacer Acreditación ahora, en una frase. */
export function siguientePaso(caso: CasoAcreditacion, pasos: PasoCaso[]): SiguientePaso {
  if (caso.cancelado) return { titulo: "Caso cerrado", detalle: caso.motivo ?? "Este caso ya no admite cambios.", nivel: "neutral" };
  if (caso.estadoFolio === "acreditado") return { titulo: "Acreditado", detalle: "El mandante aprobó. No quedan acciones de Acreditación.", nivel: "ok" };
  if (caso.estadoFolio === "en_auditoria") return { titulo: "Registrar la respuesta del mandante", detalle: "El expediente ya se envió. Anota si el mandante lo acreditó o lo observó.", nivel: "neutral" };
  if (caso.estadoFolio === "observado") return { titulo: "Corregir la observación y reenviar", detalle: caso.motivo ? `Observación: ${caso.motivo}` : "Corrige el expediente y vuelve a cargarlo.", nivel: "warn" };
  const alerta = pasos.find((p) => p.estado === "alerta");
  if (alerta) return { titulo: `${alerta.nombre}: ${alerta.detalle.toLowerCase()}`, detalle: "Mientras esto no se resuelva, la persona no puede avanzar. Descarta el caso o espera una nueva respuesta.", nivel: "crit" };
  const previos = pasos.filter((p) => ["mandante", "documentos", "preocupacional"].includes(p.id) && p.estado !== "hecho");
  if (previos.length) return { titulo: `Falta: ${previos.map((p) => p.nombre.toLowerCase()).join(", ")}`, detalle: "Se gestionan en paralelo. Con los tres listos puedes confirmar la fecha de ingreso.", nivel: "warn" };
  if (caso.estado === "seleccionado") return { titulo: "Confirmar la fecha de ingreso", detalle: "Con la fecha confirmada se crean las tareas y parten los cursos. Pide los cursos con al menos 48 h de anticipación.", nivel: "neutral" };
  const cursos = pasos.find((p) => p.id === "cursos");
  if (cursos?.estado !== "hecho") return { titulo: "Esperar los cursos de Capacitación", detalle: `${cursos?.detalle ?? ""}. La carga se habilita cuando terminen todos.`, nivel: "neutral" };
  return { titulo: "Cargar el expediente al mandante", detalle: "Todo está listo. Cada día que pasa es tiempo perdido por una acreditación que no se envió.", nivel: "warn" };
}

/* ---------- Resumen y orden ---------- */

export const vigente = (c: CasoAcreditacion) => !c.cancelado && c.estadoFolio !== "acreditado";
export const requiereAccion = (c: CasoAcreditacion) => !c.cancelado && (c.estadoFolio === "pendiente" || c.estadoFolio === "observado");

export interface CierreFolio { dias: number; texto: string; nivel: Nivel }

/** Días hábiles que quedan para el cierre de la ventana del caso (negativo = ya cerró). */
export function cierreDeFolio(caso: CasoAcreditacion, ventana: VentanaFolio | undefined, hoy: string, feriados: string[] = []): CierreFolio | null {
  if (!ventana || !requiereAccion(caso)) return null;
  if (ventana.cierre < hoy) return { dias: -1, texto: "Folio cerrado", nivel: "crit" };
  const dias = diasHabiles(hoy, ventana.cierre, feriados);
  return { dias, texto: dias === 0 ? "Cierra hoy" : `Cierra en ${dias} d háb.`, nivel: dias <= 2 ? "crit" : dias <= 5 ? "warn" : "neutral" };
}

export function resumenCasos(casos: CasoAcreditacion[], ventanas: VentanaFolio[], hoy: string, feriados: string[]) {
  const vigentes = casos.filter(vigente);
  return {
    activos: vigentes.length,
    porAccion: vigentes.filter(requiereAccion).length,
    enMandante: vigentes.filter((c) => c.estadoFolio === "en_auditoria").length,
    cierranPronto: vigentes.filter((c) => {
      const cierre = cierreDeFolio(c, ventanas.find((v) => v.id === c.ventanaId), hoy, feriados);
      return cierre ? cierre.dias <= 2 : false;
    }).length,
    tiempoPerdido: casos.filter((c) => !c.cancelado).reduce((n, c) => n + tiempoPerdido(c.listoEl, c.fechasMandante?.respuestaEl, hoy, feriados), 0),
  };
}

export type FiltroCasos = "todos" | "accion" | "mandante" | "acreditados" | "cerrados";
export function filtrarCasos(casos: CasoAcreditacion[], filtro: FiltroCasos, texto: string): CasoAcreditacion[] {
  const q = texto.trim().toLocaleLowerCase("es-CL");
  return casos.filter((c) => {
    if (q && !`${c.nombre} ${c.rut} ${c.mandante}`.toLocaleLowerCase("es-CL").includes(q)) return false;
    if (filtro === "accion") return requiereAccion(c);
    if (filtro === "mandante") return !c.cancelado && c.estadoFolio === "en_auditoria";
    if (filtro === "acreditados") return !c.cancelado && c.estadoFolio === "acreditado";
    if (filtro === "cerrados") return !!c.cancelado;
    return true;
  });
}
