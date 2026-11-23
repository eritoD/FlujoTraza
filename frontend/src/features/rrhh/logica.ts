/**
 * Lógica pura de la vista de RRHH (paquete R): filtros del pipeline, alertas, agrupación por etapa,
 * formulario de nueva orden y diferencias de la ficha. Sin React: se prueba en __tests__/logica.test.ts.
 */
import { AREAS, CAMPOS_FICHA, ETAPAS_RRHH, META_ANTICIPACION_PREAVISO } from "@/domain/constantes";
import { diasHabiles, esHabil, sumarDias, sumarHabiles } from "@/domain/fechas";
import { anticipacionPreaviso, camposFaltantes, etapaRrhh, normalizarRut, type PlazoPrevisto } from "@/domain/rrhh";
import type {
  AreaId,
  CampoFicha,
  Cargo,
  EtapaRrhh,
  GrupoId,
  ISODate,
  Ingreso,
  ProyectoId,
  ResultadoPreocupacional,
  TallaRopa,
  Tecnico,
} from "@/domain/types";
import type { CambiosFicha, NuevoIngresoInput } from "@/services/api";

/* ------------------------------------------------------------------ */
/* Filtros del pipeline (en la URL)                                    */
/* ------------------------------------------------------------------ */

export interface FiltrosRrhh {
  proyectoId: ProyectoId | "";
  grupoId: GrupoId | "";
  /** Nombre o RUT. */
  q: string;
  etapa: EtapaRrhh | "";
}

export const FILTROS_RRHH_VACIOS: FiltrosRrhh = { proyectoId: "", grupoId: "", q: "", etapa: "" };

export function leerFiltrosRrhh(p: URLSearchParams): FiltrosRrhh {
  const etapa = p.get("etapa") ?? "";
  return {
    proyectoId: p.get("proyecto") ?? "",
    grupoId: p.get("grupo") ?? "",
    q: p.get("q") ?? "",
    etapa: ETAPAS_RRHH.some((e) => e.id === etapa) ? (etapa as EtapaRrhh) : "",
  };
}

/** Minúsculas y sin tildes, para buscar "ibanez" y encontrar "Ibáñez". */
export function normalizarTexto(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/** ¿Coincide el ingreso con la búsqueda? Por nombre (sin tildes) o por RUT (solo dígitos y K). */
export function coincideBusqueda(i: Ingreso, q: string): boolean {
  const t = normalizarTexto(q);
  if (!t) return true;
  if (normalizarTexto(i.tecnico.nombre).includes(t)) return true;
  const rutQ = t.replace(/[^0-9k]/g, "");
  return rutQ.length >= 3 && i.tecnico.rut.toLowerCase().replace(/[^0-9k]/g, "").includes(rutQ);
}

/** Filtra por proyecto, grupo y búsqueda (la etapa se aplica aparte para poder contar todas). */
export function filtrarOrdenes(ingresos: readonly Ingreso[], f: Pick<FiltrosRrhh, "proyectoId" | "grupoId" | "q">): Ingreso[] {
  return ingresos.filter(
    (i) => (!f.proyectoId || i.proyectoId === f.proyectoId) && (!f.grupoId || i.grupoId === f.grupoId) && coincideBusqueda(i, f.q),
  );
}

/* ------------------------------------------------------------------ */
/* Etapas y alertas                                                    */
/* ------------------------------------------------------------------ */

/** Etapas en que RRHH todavía puede actuar antes del Día D (columnas del tablero). */
export const ETAPAS_ACTIVAS: EtapaRrhh[] = ["preocupacional", "preaviso", "contrato", "listo_dia_d"];
/** Etapas cerradas: se muestran como lista compacta bajo el tablero. */
export const ETAPAS_CERRADAS: EtapaRrhh[] = ["ingresado", "cancelado"];

const compararOrden = (a: Ingreso, b: Ingreso) =>
  a.diaD.localeCompare(b.diaD) || a.tecnico.nombre.localeCompare(b.tecnico.nombre, "es");

/** Órdenes por etapa: las activas por Día D más próximo; las cerradas, el Día D más reciente primero. */
export function agruparPorEtapa(ingresos: readonly Ingreso[]): Record<EtapaRrhh, Ingreso[]> {
  const r = Object.fromEntries(ETAPAS_RRHH.map((e) => [e.id, [] as Ingreso[]])) as Record<EtapaRrhh, Ingreso[]>;
  for (const i of ingresos) r[etapaRrhh(i)].push(i);
  for (const e of ETAPAS_ACTIVAS) r[e].sort(compararOrden);
  for (const e of ETAPAS_CERRADAS) r[e].sort((a, b) => -compararOrden(a, b));
  return r;
}

export interface AlertaFaltantes {
  ingreso: Ingreso;
  campos: CampoFicha[];
}
export interface AlertaAnticipacion {
  ingreso: Ingreso;
  /** Días hábiles de anticipación del pre-aviso (bajo la meta). */
  dias: number;
}
export interface AlertaContrato {
  ingreso: Ingreso;
  estado: "vencida" | "porvencer";
  atraso: number;
}
export interface AlertasRrhh {
  faltantes: AlertaFaltantes[];
  anticipacion: AlertaAnticipacion[];
  contrato: AlertaContrato[];
  total: number;
}

/**
 * Alertas del pipeline. Datos faltantes: toda orden vigente (Logística y TI los necesitan aunque ya
 * haya ingresado). Pre-aviso con poca anticipación y contrato vencido o por vencer: solo órdenes que
 * aún no llegan al Día D, porque es donde RRHH todavía puede hacer algo.
 */
export function alertasRrhh(ingresos: readonly Ingreso[], feriados: readonly ISODate[] = []): AlertasRrhh {
  const faltantes: AlertaFaltantes[] = [];
  const anticipacion: AlertaAnticipacion[] = [];
  const contrato: AlertaContrato[] = [];
  for (const i of [...ingresos].sort(compararOrden)) {
    if (i.cancelado) continue;
    const campos = camposFaltantes(i.tecnico);
    if (campos.length) faltantes.push({ ingreso: i, campos });
    if (!ETAPAS_ACTIVAS.includes(etapaRrhh(i))) continue;
    const dias = anticipacionPreaviso(i, feriados);
    if (dias < META_ANTICIPACION_PREAVISO) anticipacion.push({ ingreso: i, dias });
    const k = i.tareas.contrato;
    if (!k.cerradaEl && (k.estado === "vencida" || k.estado === "porvencer")) {
      contrato.push({ ingreso: i, estado: k.estado, atraso: k.atraso });
    }
  }
  return { faltantes, anticipacion, contrato, total: faltantes.length + anticipacion.length + contrato.length };
}

/** "teléfono, correo y talla de ropa" (en minúscula salvo "RUT", para usar dentro de una frase). */
export function textoCampos(campos: readonly CampoFicha[]): string {
  const nombres = campos.map((c) => {
    const n = CAMPOS_FICHA.find((x) => x.id === c)?.nombre ?? c;
    return n === "RUT" ? n : n.toLowerCase();
  });
  if (nombres.length <= 1) return nombres.join("");
  return `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

/* ------------------------------------------------------------------ */
/* Nueva orden                                                         */
/* ------------------------------------------------------------------ */

/** Estado del formulario de nueva orden: todo como texto, tal como lo escribe la persona. */
export interface FormularioOrden {
  nombre: string;
  rut: string;
  cargo: Cargo | "";
  telefono: string;
  email: string;
  fechaNacimiento: string;
  direccion: string;
  comuna: string;
  contactoNombre: string;
  contactoTelefono: string;
  licenciaClaseB: boolean;
  calzado: string;
  ropa: TallaRopa | "";
  proyectoId: ProyectoId | "";
  diaD: ISODate | "";
  preAviso: ISODate;
  preocupacionalResultado: Exclude<ResultadoPreocupacional, "rechazado">;
  /** Vacío = misma fecha del pre-aviso. */
  preocupacionalFecha: ISODate | "";
}

export function formularioOrdenVacio(hoy: ISODate): FormularioOrden {
  return {
    nombre: "", rut: "", cargo: "", telefono: "", email: "", fechaNacimiento: "", direccion: "", comuna: "",
    contactoNombre: "", contactoTelefono: "", licenciaClaseB: false, calzado: "", ropa: "",
    proyectoId: "", diaD: "", preAviso: hoy, preocupacionalResultado: "aprobado", preocupacionalFecha: "",
  };
}

const recortar = (s: string) => s.trim();

/** Convierte el formulario en la entrada de crearIngreso (opcionales vacíos se omiten). */
export function aNuevoIngreso(f: FormularioOrden): NuevoIngresoInput {
  const tecnico: NuevoIngresoInput["tecnico"] = {
    nombre: recortar(f.nombre),
    rut: normalizarRut(f.rut) ?? recortar(f.rut),
    cargo: f.cargo as Cargo,
    licenciaClaseB: f.licenciaClaseB,
    tallas: { calzado: f.calzado ? Number(f.calzado) : null, ropa: f.ropa || null },
    preocupacional: { fecha: f.preocupacionalFecha || f.preAviso, resultado: f.preocupacionalResultado },
  };
  if (recortar(f.telefono)) tecnico.telefono = recortar(f.telefono);
  if (recortar(f.email)) tecnico.email = recortar(f.email);
  if (f.fechaNacimiento) tecnico.fechaNacimiento = f.fechaNacimiento;
  if (recortar(f.direccion)) tecnico.direccion = recortar(f.direccion);
  if (recortar(f.comuna)) tecnico.comuna = recortar(f.comuna);
  if (recortar(f.contactoNombre) || recortar(f.contactoTelefono)) {
    tecnico.contactoEmergencia = { nombre: recortar(f.contactoNombre), telefono: recortar(f.contactoTelefono) };
  }
  return { tecnico, proyectoId: f.proyectoId, diaD: f.diaD, preAviso: f.preAviso };
}

/** Datos de ficha que quedarían faltantes con lo escrito (para avisar antes de guardar). */
export function faltantesFormulario(f: FormularioOrden): CampoFicha[] {
  // El RUT es obligatorio: si falta es un error del formulario, no un dato pendiente.
  const t = aNuevoIngreso(f).tecnico;
  return camposFaltantes({
    id: "", nombre: t.nombre, cargo: t.cargo, rut: t.rut, telefono: t.telefono ?? "", email: t.email ?? "",
    contactoEmergencia: t.contactoEmergencia, licenciaClaseB: false,
    preocupacional: t.preocupacional!, tallas: t.tallas!,
  }).filter((c) => c !== "rut");
}

/** Primer Día D que cumple la meta de anticipación si el pre-aviso sale en `preAviso`. */
export function diaDSugerido(preAviso: ISODate, feriados: readonly ISODate[] = []): ISODate {
  return sumarHabiles(preAviso, META_ANTICIPACION_PREAVISO, feriados);
}

/** Próximo día hábil desde `f` (incluido). */
export function proximoHabil(f: ISODate, feriados: readonly ISODate[] = []): ISODate {
  let r = f;
  while (!esHabil(r, feriados)) r = sumarDias(r, 1);
  return r;
}

/** Anticipación prevista de una orden nueva; null si aún no hay Día D válido. */
export function anticipacionPrevista(preAviso: ISODate, diaD: ISODate | "", feriados: readonly ISODate[] = []): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(diaD) || !/^\d{4}-\d{2}-\d{2}$/.test(preAviso) || diaD < preAviso) return null;
  return diasHabiles(preAviso, diaD, feriados);
}

export interface PlazosArea {
  areaId: AreaId;
  nombre: string;
  plazos: PlazoPrevisto[];
}

/** Plazos de la vista previa agrupados por área (orden de AREAS), cada área por fecha. */
export function plazosPorArea(plazos: readonly PlazoPrevisto[]): PlazosArea[] {
  return AREAS.map((a) => ({
    areaId: a.id,
    nombre: a.nombre,
    plazos: plazos.filter((p) => p.areaId === a.id).sort((x, y) => x.offset - y.offset),
  })).filter((g) => g.plazos.length > 0);
}

/* ------------------------------------------------------------------ */
/* Ficha: formulario de edición y cambios                              */
/* ------------------------------------------------------------------ */

export interface FormularioFicha {
  nombre: string;
  rut: string;
  cargo: Cargo;
  telefono: string;
  email: string;
  fechaNacimiento: string;
  direccion: string;
  comuna: string;
  contactoNombre: string;
  contactoTelefono: string;
  licenciaClaseB: boolean;
  calzado: string;
  ropa: TallaRopa | "";
  preocupacionalResultado: ResultadoPreocupacional;
  preocupacionalFecha: ISODate;
}

export function formularioDeTecnico(t: Tecnico): FormularioFicha {
  return {
    nombre: t.nombre,
    rut: t.rut,
    cargo: t.cargo,
    telefono: t.telefono,
    email: t.email,
    fechaNacimiento: t.fechaNacimiento ?? "",
    direccion: t.direccion ?? "",
    comuna: t.comuna ?? "",
    contactoNombre: t.contactoEmergencia?.nombre ?? "",
    contactoTelefono: t.contactoEmergencia?.telefono ?? "",
    licenciaClaseB: t.licenciaClaseB,
    calzado: t.tallas.calzado == null ? "" : String(t.tallas.calzado),
    ropa: t.tallas.ropa ?? "",
    preocupacionalResultado: t.preocupacional.resultado,
    preocupacionalFecha: t.preocupacional.fecha,
  };
}

/**
 * Solo lo que cambió respecto del técnico guardado (CambiosFicha). Tallas y preocupacional se envían
 * completos; un opcional vaciado se envía como "" (el servidor lo quita).
 */
export function cambiosFicha(t: Tecnico, f: FormularioFicha): CambiosFicha {
  const o = formularioDeTecnico(t);
  const c: CambiosFicha = {};
  const texto = ["nombre", "telefono", "email", "fechaNacimiento", "direccion", "comuna"] as const;
  for (const k of texto) if (f[k].trim() !== o[k].trim()) c[k] = f[k].trim();
  if (f.rut.trim() !== o.rut) {
    const n = normalizarRut(f.rut);
    if (n !== o.rut) c.rut = n ?? f.rut.trim();
  }
  if (f.cargo !== o.cargo) c.cargo = f.cargo;
  if (f.licenciaClaseB !== o.licenciaClaseB) c.licenciaClaseB = f.licenciaClaseB;
  if (f.contactoNombre.trim() !== o.contactoNombre || f.contactoTelefono.trim() !== o.contactoTelefono) {
    c.contactoEmergencia = { nombre: f.contactoNombre.trim(), telefono: f.contactoTelefono.trim() };
  }
  if (f.calzado !== o.calzado || f.ropa !== o.ropa) {
    c.tallas = { calzado: f.calzado ? Number(f.calzado) : null, ropa: f.ropa || null };
  }
  if (f.preocupacionalResultado !== o.preocupacionalResultado || f.preocupacionalFecha !== o.preocupacionalFecha) {
    c.preocupacional = { fecha: f.preocupacionalFecha, resultado: f.preocupacionalResultado };
  }
  return c;
}

/* ------------------------------------------------------------------ */
/* Cumplimiento                                                        */
/* ------------------------------------------------------------------ */

/** Tope del eje de anticipación (días hábiles): entero, al menos meta + 2, con aire sobre el máximo. */
export function topeEjeDias(valores: readonly number[], meta = META_ANTICIPACION_PREAVISO): number {
  const max = Math.max(meta + 2, ...valores.filter((v) => Number.isFinite(v)));
  return Math.ceil(max + 0.5);
}

/** Marcas enteras del eje 0…tope, con paso que deja como mucho ~6 marcas. */
export function marcasEje(tope: number): number[] {
  const paso = Math.max(1, Math.ceil(tope / 6));
  const r: number[] = [];
  for (let v = 0; v <= tope; v += paso) r.push(v);
  return r;
}
