import { documentosPendientes, type CasoAcreditacion, type VentanaFolio } from "@/domain/acreditacion";
import { AREA_POR_ID, CURSOS } from "@/domain/constantes";
import { crearFecha, diasHabiles, diaSemana, esHabil, sumarDias, sumarHabiles } from "@/domain/fechas";
import type { Ingreso, Nivel } from "@/domain/types";
import { resultadoMandante, resultadoPreocupacional, vigente } from "./modelo";

/** Días hábiles de antelación, antes de la fecha de ingreso, con que debe estar listo cada requisito. Ajustables. */
export const ANTELACION = { mandante: 5, preocupacional: 4, documentos: 3, cursos: 2 } as const;

export type TipoHito =
  | "mandante" | "preocupacional" | "documentos" | "pedir_cursos" | "ingreso" | "curso"
  | "carga" | "cierre_folio" | "apertura_folio" | "respuesta" | "compromiso";

export const TIPOS_HITO: { id: TipoHito; nombre: string; ayuda: string }[] = [
  { id: "mandante", nombre: "Validación del mandante", ayuda: "Respuesta que se necesita para poder ingresar" },
  { id: "preocupacional", nombre: "Preocupacional", ayuda: "Examen aprobado antes de fijar la fecha" },
  { id: "documentos", nombre: "Documentos para contrato", ayuda: "Documentos mínimos completos antes de firmar" },
  { id: "pedir_cursos", nombre: "Pedir cursos (48 h)", ayuda: "Último día para pedir cursos sin sobrecosto" },
  { id: "ingreso", nombre: "Fecha de ingreso", ayuda: "Ingreso confirmado o tentativo" },
  { id: "curso", nombre: "Fin de cursos", ayuda: "Día en que terminan los cursos pendientes y se puede cargar" },
  { id: "carga", nombre: "Carga al mandante", ayuda: "Último día para subir el expediente" },
  { id: "cierre_folio", nombre: "Cierre de folio", ayuda: "Cierre de la ventana del mandante" },
  { id: "apertura_folio", nombre: "Apertura de folio", ayuda: "Desde aquí se puede cargar" },
  { id: "respuesta", nombre: "Respuesta del mandante", ayuda: "Fecha en que debe responder" },
  { id: "compromiso", nombre: "Compromisos de áreas", ayuda: "Fechas que prometió cada área" },
];

export interface Hito {
  id: string;
  fecha: string;
  tipo: TipoHito;
  titulo: string;
  /** Persona o caso al que pertenece, si aplica. */
  casoId?: string;
  persona?: string;
  mandante?: string;
  detalle?: string;
  /** La fecha base es tentativa, no confirmada. */
  tentativa?: boolean;
  /** Días hábiles desde hoy (negativo = vencido). */
  dias: number;
  nivel: Nivel;
}

export function nivelPorPlazo(dias: number): Nivel {
  return dias < 0 ? "crit" : dias <= 2 ? "crit" : dias <= 5 ? "warn" : "neutral";
}

export function textoPlazo(dias: number): string {
  if (dias < 0) return `Vencido hace ${-dias} d háb.`;
  if (dias === 0) return "Hoy";
  if (dias === 1) return "Mañana";
  return `En ${dias} d háb.`;
}

/** Todos los hitos del calendario a partir de los casos, las ventanas y los ingresos. */
export function construirHitos(
  casos: CasoAcreditacion[], ventanas: VentanaFolio[], ingresos: Ingreso[], hoy: string, feriados: string[],
): Hito[] {
  const hitos: Hito[] = [];
  const dias = (f: string) => diasHabiles(hoy, f, feriados);
  const poner = (h: Omit<Hito, "dias" | "nivel"> & { nivel?: Nivel }) => {
    const d = dias(h.fecha);
    hitos.push({ ...h, dias: d, nivel: h.nivel ?? nivelPorPlazo(d) });
  };

  for (const c of casos.filter(vigente)) {
    const ingreso = ingresos.find((i) => i.id === c.ingresoId);
    const base = c.fechaIngreso ?? c.fechaTentativa;
    const tentativa = !c.fechaIngreso;
    const comun = { casoId: c.id, persona: c.nombre, mandante: c.mandante };
    const ventana = ventanas.find((v) => v.id === c.ventanaId);

    if (base) {
      poner({ ...comun, id: `${c.id}:ingreso`, fecha: base, tipo: "ingreso", tentativa, nivel: "neutral",
        titulo: `${tentativa ? "Ingreso tentativo" : "Ingreso"}: ${c.nombre}`, detalle: tentativa ? "Aún no confirmado" : "Fecha confirmada" });
      if (c.estado === "seleccionado") {
        if (resultadoMandante(c) !== "aprobada") poner({ ...comun, id: `${c.id}:mandante`, fecha: sumarHabiles(base, -ANTELACION.mandante, feriados), tipo: "mandante", tentativa,
          titulo: `Validación del mandante: ${c.nombre}`, detalle: resultadoMandante(c) === "rechazada" ? "El mandante la rechazó" : "Falta la respuesta del mandante" });
        if (resultadoPreocupacional(c) !== "aprobado") poner({ ...comun, id: `${c.id}:preo`, fecha: sumarHabiles(base, -ANTELACION.preocupacional, feriados), tipo: "preocupacional", tentativa,
          titulo: `Preocupacional: ${c.nombre}`, detalle: resultadoPreocupacional(c) === "rechazado" ? "Examen rechazado" : "Examen sin aprobar" });
        poner({ ...comun, id: `${c.id}:pedir-cursos`, fecha: sumarHabiles(base, -ANTELACION.cursos, feriados), tipo: "pedir_cursos", tentativa,
          titulo: `Pedir cursos a CAEM: ${c.nombre}`, detalle: "Después de esta fecha el pedido tiene sobrecosto" });
      }
      const faltan = documentosPendientes(c.documentosEntregados ?? []).length;
      if (faltan) poner({ ...comun, id: `${c.id}:docs`, fecha: sumarHabiles(base, -ANTELACION.documentos, feriados), tipo: "documentos", tentativa,
        titulo: `Documentos para contrato: ${c.nombre}`, detalle: `Faltan ${faltan} de 5 documentos` });
    }

    if (ingreso && c.estadoFolio !== "en_auditoria") {
      // Para Acreditación importa cuándo terminan los cursos: desde ese día se puede cargar el expediente.
      const pendientes = CURSOS.filter((curso) => ingreso.tareas[curso.id] && !ingreso.tareas[curso.id].cerradaEl);
      if (pendientes.length) {
        const termina = pendientes.map((curso) => ingreso.tareas[curso.id].plazo).sort().at(-1)!;
        poner({ ...comun, id: `${c.id}:cursos`, fecha: termina, tipo: "curso", titulo: `Terminan los cursos: ${c.nombre}`,
          detalle: `Pendientes: ${pendientes.map((curso) => curso.nombre).join(", ")}` });
      }
    }
    if (ventana && (c.estadoFolio === "pendiente" || c.estadoFolio === "observado")) {
      poner({ ...comun, id: `${c.id}:carga`, fecha: ventana.cierre, tipo: "carga",
        titulo: `Cargar a ${c.mandante}: ${c.nombre}`, detalle: c.estadoFolio === "observado" ? "Reenviar tras la observación" : "Último día de la ventana" });
    }
    if (c.estadoFolio === "en_auditoria" && c.fechasMandante?.respuestaEsperadaEl) {
      poner({ ...comun, id: `${c.id}:respuesta`, fecha: c.fechasMandante.respuestaEsperadaEl, tipo: "respuesta",
        titulo: `Respuesta de ${c.mandante}: ${c.nombre}`, detalle: "Hacer seguimiento si no responde" });
    }
    for (const p of c.compromisos) {
      poner({ ...comun, id: `${c.id}:comp:${p.areaId}`, fecha: p.fecha, tipo: "compromiso", nivel: "neutral",
        titulo: `${AREA_POR_ID[p.areaId].nombre} se comprometió: ${c.nombre}`, detalle: ventana && p.fecha > ventana.cierre ? "Supera el cierre del folio" : undefined });
    }
  }

  for (const v of ventanas) {
    const pendientes = casos.filter((c) => c.ventanaId === v.id && vigente(c) && (c.estadoFolio === "pendiente" || c.estadoFolio === "observado")).length;
    poner({ id: `${v.id}:apertura`, fecha: v.apertura, tipo: "apertura_folio", nivel: "neutral", mandante: v.mandante, titulo: `Abre el folio de ${v.mandante}` });
    poner({ id: `${v.id}:cierre`, fecha: v.cierre, tipo: "cierre_folio", mandante: v.mandante, titulo: `Cierra el folio de ${v.mandante}`,
      detalle: pendientes ? `${pendientes} ${pendientes === 1 ? "caso sin cargar" : "casos sin cargar"}` : "Sin casos pendientes", nivel: pendientes ? undefined : "neutral" });
  }
  return hitos.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.titulo.localeCompare(b.titulo, "es-CL"));
}

/** Los hitos que ya pasaron cuentan como "vencidos" solo si siguen pidiendo acción. */
const INFORMATIVOS: TipoHito[] = ["ingreso", "apertura_folio", "compromiso"];
export const esAccionable = (h: Hito) => !INFORMATIVOS.includes(h.tipo);

export interface GrupoAgenda { id: "vencido" | "hoy" | "semana" | "mes"; titulo: string; hitos: Hito[] }

/** Agenda de acción: qué hacer ya, esta semana y este mes. */
export function agendaDeAccion(hitos: Hito[], hoy: string): GrupoAgenda[] {
  const accionables = hitos.filter(esAccionable);
  const semana = sumarDias(hoy, 7);
  const mes = sumarDias(hoy, 30);
  return ([
    { id: "vencido", titulo: "Vencido", hitos: accionables.filter((h) => h.fecha < hoy).sort((a, b) => b.fecha.localeCompare(a.fecha)) },
    { id: "hoy", titulo: "Hoy", hitos: accionables.filter((h) => h.fecha === hoy) },
    { id: "semana", titulo: "Próximos 7 días", hitos: accionables.filter((h) => h.fecha > hoy && h.fecha <= semana) },
    { id: "mes", titulo: "Este mes", hitos: accionables.filter((h) => h.fecha > semana && h.fecha <= mes) },
  ] satisfies GrupoAgenda[]).filter((g) => g.hitos.length);
}

export interface DiaCalendario { fecha: string; delMes: boolean; habil: boolean }

/** Semanas (lunes a domingo) que cubren el mes "YYYY-MM". */
export function semanasDelMes(mes: string, feriados: string[] = []): DiaCalendario[][] {
  const [anio, nMes] = mes.split("-").map(Number);
  const primero = crearFecha(anio, nMes, 1);
  const retroceso = (diaSemana(primero) + 6) % 7;
  let cursor = sumarDias(primero, -retroceso);
  const semanas: DiaCalendario[][] = [];
  do {
    const semana: DiaCalendario[] = [];
    for (let i = 0; i < 7; i++) {
      semana.push({ fecha: cursor, delMes: cursor.slice(0, 7) === mes, habil: esHabil(cursor, feriados) });
      cursor = sumarDias(cursor, 1);
    }
    semanas.push(semana);
  } while (cursor.slice(0, 7) === mes);
  return semanas;
}

export function mesVecino(mes: string, delta: number): string {
  const [anio, nMes] = mes.split("-").map(Number);
  const f = crearFecha(anio, nMes + delta, 1);
  return f.slice(0, 7);
}

const CORTO: Record<TipoHito, string> = {
  mandante: "Mandante", preocupacional: "Preocup.", documentos: "Docs", pedir_cursos: "Pedir cursos", ingreso: "Ingreso",
  curso: "Fin cursos", carga: "Cargar", cierre_folio: "Cierra", apertura_folio: "Abre", respuesta: "Respuesta", compromiso: "Compromiso",
};

/** Texto breve para la celda del calendario. */
export function etiquetaCorta(h: Hito): string {
  if (h.tipo === "cierre_folio" || h.tipo === "apertura_folio") return `${CORTO[h.tipo]} ${h.mandante}`;
  return `${CORTO[h.tipo]} · ${h.persona?.split(" ")[0] ?? ""}`;
}

/** Orden dentro de una celda: lo urgente y accionable primero. */
export function porUrgencia(a: Hito, b: Hito): number {
  const peso = (h: Hito) => (esAccionable(h) ? (h.nivel === "crit" ? 0 : h.nivel === "warn" ? 1 : 2) : 3);
  return peso(a) - peso(b) || a.titulo.localeCompare(b.titulo, "es-CL");
}
