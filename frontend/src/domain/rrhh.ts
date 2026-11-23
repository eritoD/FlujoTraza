/**
 * Reglas de RRHH (PLAN-V2.md, paquete B): RUT chileno, ficha del técnico (campos faltantes y validación),
 * etapa de la orden de ingreso, plazos que genera un Día D y métricas de RRHH.
 * Lógica pura: la usan el mock y la vista de RRHH (validación en línea con las mismas reglas que el servidor).
 */
import {
  CARGOS_VALIDOS,
  META_ANTICIPACION_PREAVISO,
  TALLAS_CALZADO_FICHA,
  TALLAS_ROPA_FICHA,
  TAREAS,
} from "./constantes";
import { diasHabiles, esHabil, pct, sumarHabiles } from "./fechas";
import { nivel } from "./metricas";
import type {
  AreaId,
  CampoFicha,
  DatosFicha,
  EtapaRrhh,
  GrupoId,
  ISODate,
  Ingreso,
  IngresoId,
  Nivel,
  ProyectoId,
  TareaDefId,
  Tecnico,
} from "./types";

/* ------------------------------------------------------------------ */
/* RUT chileno                                                         */
/* ------------------------------------------------------------------ */

/** Dígito verificador (módulo 11) de un cuerpo de RUT: "0"–"9" o "K". */
export function calcularDvRut(cuerpo: number | string): string {
  const digitos = String(cuerpo).replace(/\D/g, "");
  let suma = 0;
  let factor = 2;
  for (let i = digitos.length - 1; i >= 0; i--) {
    suma += Number(digitos[i]) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }
  const r = 11 - (suma % 11);
  return r === 11 ? "0" : r === 10 ? "K" : String(r);
}

/** "12.345.678-5" a partir del cuerpo y el dígito verificador. */
export function formatearRut(cuerpo: number | string, dv: string): string {
  const c = String(cuerpo).replace(/\D/g, "").replace(/^0+/, "");
  return `${c.replace(/\B(?=(\d{3})+(?!\d))/g, ".")}-${dv.toUpperCase()}`;
}

/**
 * Normaliza un RUT escrito de cualquier forma ("12345678-5", "12.345.678-5", "123456785", "7654321-k")
 * a "12.345.678-5". Devuelve null si el formato no es válido o el dígito verificador no corresponde.
 */
export function normalizarRut(texto: string): string | null {
  const limpio = (texto ?? "").trim().replace(/[.\s-]/g, "").toUpperCase();
  const m = /^(\d{1,8})([0-9K])$/.exec(limpio);
  if (!m) return null;
  const [, cuerpo, dv] = m;
  if (Number(cuerpo) < 100_000) return null;
  if (calcularDvRut(cuerpo) !== dv) return null;
  return formatearRut(cuerpo, dv);
}

export function validarRut(texto: string): boolean {
  return normalizarRut(texto) !== null;
}

/* ------------------------------------------------------------------ */
/* Ficha del técnico                                                   */
/* ------------------------------------------------------------------ */

const vacio = (s: string | undefined | null) => !s || !s.trim();

/** Campos obligatorios de la ficha que están vacíos, en el orden de CAMPOS_FICHA. */
export function camposFaltantes(t: Tecnico): CampoFicha[] {
  const r: CampoFicha[] = [];
  if (vacio(t.rut)) r.push("rut");
  if (vacio(t.telefono)) r.push("telefono");
  if (vacio(t.email)) r.push("email");
  if (!t.contactoEmergencia || vacio(t.contactoEmergencia.nombre) || vacio(t.contactoEmergencia.telefono)) {
    r.push("contactoEmergencia");
  }
  if (t.tallas.calzado == null) r.push("calzado");
  if (t.tallas.ropa == null) r.push("ropa");
  return r;
}

export function validarEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());
}

/** Teléfono con al menos 8 dígitos (se aceptan +, espacios y guiones). */
export function validarTelefono(s: string): boolean {
  return /^\+?[\d\s-]+$/.test(s.trim()) && s.replace(/\D/g, "").length >= 8;
}

const ES_FECHA = /^\d{4}-\d{2}-\d{2}$/;

function fechaValida(f: unknown): f is ISODate {
  if (typeof f !== "string" || !ES_FECHA.test(f)) return false;
  const [y, m, d] = f.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/**
 * Errores por campo. Claves planas, iguales a las del formulario: "nombre", "rut", "cargo", "telefono",
 * "email", "fechaNacimiento", "contactoEmergencia", "calzado", "ropa", "preocupacional", "proyectoId",
 * "diaD", "preAviso". Vacío = sin errores.
 */
export type ErroresCampos = Partial<Record<string, string>>;

export interface OpcionesValidarFicha {
  hoy: ISODate;
  /** RUT normalizado → ingreso vigente que lo usa (para detectar duplicados). */
  rutsVigentes?: ReadonlyMap<string, IngresoId>;
  /** Ingreso que se edita (su propio RUT no cuenta como duplicado). */
  ingresoId?: IngresoId;
}

/**
 * Valida los datos de ficha presentes en `d` (los ausentes no se revisan). Texto vacío en teléfono,
 * correo o contacto se acepta: queda como dato faltante, no como error. El RUT, si viene, debe ser válido.
 */
export function validarFicha(d: Partial<DatosFicha>, op: OpcionesValidarFicha): ErroresCampos {
  const e: ErroresCampos = {};
  if ("nombre" in d && (vacio(d.nombre) || (d.nombre ?? "").trim().length < 3)) e.nombre = "Escribe el nombre completo.";
  if ("cargo" in d && !CARGOS_VALIDOS.includes(d.cargo as never)) e.cargo = "Elige un cargo.";
  if ("rut" in d) {
    const rut = normalizarRut(d.rut ?? "");
    if (vacio(d.rut)) e.rut = "Escribe el RUT.";
    else if (!rut) e.rut = "El RUT no es válido. Revisa el dígito verificador.";
    else {
      const otro = op.rutsVigentes?.get(rut);
      if (otro && otro !== op.ingresoId) e.rut = "Ya existe un ingreso vigente con este RUT.";
    }
  }
  if ("telefono" in d && !vacio(d.telefono) && !validarTelefono(d.telefono!)) e.telefono = "Escribe un teléfono válido, p. ej. +56 9 1234 5678.";
  if ("email" in d && !vacio(d.email) && !validarEmail(d.email!)) e.email = "Escribe un correo válido.";
  if ("fechaNacimiento" in d && d.fechaNacimiento) {
    if (!fechaValida(d.fechaNacimiento)) e.fechaNacimiento = "Fecha no válida.";
    else if (d.fechaNacimiento > sumarDiasAnios(op.hoy, -18)) e.fechaNacimiento = "El técnico debe ser mayor de edad.";
  }
  if ("contactoEmergencia" in d && d.contactoEmergencia) {
    const c = d.contactoEmergencia;
    const algo = !vacio(c.nombre) || !vacio(c.telefono);
    if (algo && (vacio(c.nombre) || vacio(c.telefono))) e.contactoEmergencia = "Completa nombre y teléfono del contacto.";
    else if (algo && !validarTelefono(c.telefono)) e.contactoEmergencia = "El teléfono del contacto no es válido.";
  }
  if ("tallas" in d && d.tallas) {
    const { calzado, ropa } = d.tallas;
    if (calzado != null && !TALLAS_CALZADO_FICHA.includes(calzado)) e.calzado = "Talla de calzado fuera de rango.";
    if (ropa != null && !TALLAS_ROPA_FICHA.includes(ropa)) e.ropa = "Talla de ropa no válida.";
  }
  if ("preocupacional" in d && d.preocupacional) {
    const p = d.preocupacional;
    if (!fechaValida(p.fecha)) e.preocupacional = "Fecha del preocupacional no válida.";
    else if (p.fecha > op.hoy) e.preocupacional = "El preocupacional no puede tener fecha futura.";
    else if (p.resultado === "rechazado") e.preocupacional = "Con preocupacional rechazado no corresponde una orden de ingreso: cancélala.";
    else if (!["aprobado", "pendiente"].includes(p.resultado)) e.preocupacional = "Resultado no válido.";
  }
  return e;
}

function sumarDiasAnios(f: ISODate, anios: number): ISODate {
  const [y, m, d] = f.split("-").map(Number);
  return `${y + anios}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Datos mínimos de una nueva orden de ingreso (misma forma que NuevoIngresoInput de services/api.ts). */
export interface DatosNuevoIngreso {
  tecnico: Partial<DatosFicha>;
  proyectoId: ProyectoId;
  diaD: ISODate;
  preAviso?: ISODate;
}

export interface OpcionesValidarIngreso extends OpcionesValidarFicha {
  proyectos: readonly { id: ProyectoId }[];
  feriados?: readonly ISODate[];
}

/**
 * Valida una nueva orden de ingreso. Obligatorios: nombre, RUT válido y no duplicado, cargo, proyecto,
 * Día D hábil y ≥ hoy, pre-aviso ≤ hoy y ≤ Día D (por defecto hoy). Teléfono, correo, contacto y tallas
 * pueden quedar pendientes (aparecen como datos faltantes).
 */
export function validarNuevoIngreso(input: DatosNuevoIngreso, op: OpcionesValidarIngreso): ErroresCampos {
  const t = input.tecnico ?? {};
  const e = validarFicha({ ...t, nombre: t.nombre ?? "", rut: t.rut ?? "", cargo: t.cargo }, op);
  if (!op.proyectos.some((p) => p.id === input.proyectoId)) e.proyectoId = "Elige un proyecto.";
  if (!fechaValida(input.diaD)) e.diaD = "Indica el Día D.";
  else if (!esHabil(input.diaD, op.feriados)) e.diaD = "El Día D debe ser un día hábil.";
  else if (input.diaD < op.hoy) e.diaD = "El Día D no puede estar en el pasado.";
  const pre = input.preAviso ?? op.hoy;
  if (!fechaValida(pre)) e.preAviso = "Fecha de pre-aviso no válida.";
  else if (pre > op.hoy) e.preAviso = "El pre-aviso no puede tener fecha futura.";
  else if (fechaValida(input.diaD) && pre > input.diaD) e.preAviso = "El pre-aviso debe ser anterior al Día D.";
  return e;
}

/* ------------------------------------------------------------------ */
/* Etapa de la orden y plazos                                          */
/* ------------------------------------------------------------------ */

/**
 * Etapa de RRHH, evaluada en orden: cancelado → preocupacional (sin aprobar) → preaviso (contrato sin
 * firmar) → ingresado (ya llegó el Día D) → listo_dia_d (todas las tareas con plazo ≤ D cerradas) → contrato.
 */
export function etapaRrhh(i: Ingreso): EtapaRrhh {
  if (i.cancelado) return "cancelado";
  if (i.tecnico.preocupacional.resultado !== "aprobado") return "preocupacional";
  if (!i.tareas.contrato.cerradaEl) return "preaviso";
  if (i.resumen.dia >= 0) return "ingresado";
  const previas = TAREAS.filter((d) => d.offset <= 0);
  return previas.every((d) => i.tareas[d.id].cerradaEl) ? "listo_dia_d" : "contrato";
}

export interface PlazoPrevisto {
  tareaDefId: TareaDefId;
  areaId: AreaId;
  nombre: string;
  offset: number;
  plazo: ISODate;
}

/** Plazos que genera un Día D (vista previa de la nueva orden), ordenados por fecha y luego por área. */
export function plazosDesdeDiaD(diaD: ISODate, feriados: readonly ISODate[] = []): PlazoPrevisto[] {
  return TAREAS.map((d, k) => ({ d, k }))
    .sort((a, b) => a.d.offset - b.d.offset || a.k - b.k)
    .map(({ d }) => ({
      tareaDefId: d.id,
      areaId: d.areaId,
      nombre: d.nombre,
      offset: d.offset,
      plazo: sumarHabiles(diaD, d.offset, feriados),
    }));
}

/** Días hábiles de anticipación del pre-aviso respecto del Día D. */
export function anticipacionPreaviso(i: Pick<Ingreso, "preAviso" | "diaD">, feriados: readonly ISODate[] = []): number {
  return diasHabiles(i.preAviso, i.diaD, feriados);
}

/* ------------------------------------------------------------------ */
/* Métricas                                                            */
/* ------------------------------------------------------------------ */

export interface FilaRrhhGrupo {
  grupoId: GrupoId;
  diaD: ISODate;
  /** Órdenes vigentes del grupo. */
  ordenes: number;
  /** Promedio de días hábiles de anticipación del pre-aviso. */
  anticipacionPromedio: number;
  anticipacionMinima: number;
  /** Órdenes con anticipación menor a la meta. */
  bajoMeta: number;
  contratosATiempo: number;
  contratosExigibles: number;
  /** % de contratos a tiempo; null si ninguno es exigible aún. */
  pctContratos: number | null;
  conDatosFaltantes: number;
}

export interface MetricasRrhh {
  /** Órdenes vigentes (sin canceladas). */
  ordenes: number;
  anticipacion: {
    /** Promedio de días hábiles; null sin órdenes. */
    promedio: number | null;
    meta: number;
    cumplen: number;
    total: number;
    pct: number | null;
    nivel: Nivel;
  };
  /** Firma de contrato: exigibles = plazo ≤ hoy (mismo criterio que el cumplimiento por área). */
  contratos: {
    aTiempo: number;
    tarde: number;
    vencidos: number;
    exigibles: number;
    pct: number | null;
    nivel: Nivel;
  };
  datosFaltantes: {
    ordenes: number;
    ingresoIds: IngresoId[];
    porCampo: Record<CampoFicha, number>;
  };
  /** Todas las órdenes (incluidas las canceladas) por etapa. */
  porEtapa: Record<EtapaRrhh, number>;
  /** Por grupo de ingreso, en orden de Día D. */
  porGrupo: FilaRrhhGrupo[];
}

/** Métricas de RRHH sobre una lista de ingresos (la pantalla decide los filtros). */
export function metricasRrhh(ingresos: readonly Ingreso[], hoy: ISODate, feriados: readonly ISODate[] = []): MetricasRrhh {
  const vigentes = ingresos.filter((i) => !i.cancelado);
  const porEtapa: Record<EtapaRrhh, number> = {
    preocupacional: 0, preaviso: 0, contrato: 0, listo_dia_d: 0, ingresado: 0, cancelado: 0,
  };
  for (const i of ingresos) porEtapa[etapaRrhh(i)]++;

  const anticip = vigentes.map((i) => anticipacionPreaviso(i, feriados));
  const cumplen = anticip.filter((a) => a >= META_ANTICIPACION_PREAVISO).length;
  const pAnt = pct(cumplen, vigentes.length);

  const exigible = (i: Ingreso) => i.tareas.contrato.plazo <= hoy && i.tareas.contrato.estado !== "anulada";
  const contratos = vigentes.filter(exigible);
  const aTiempo = contratos.filter((i) => i.tareas.contrato.estado === "ok").length;
  const pCont = pct(aTiempo, contratos.length);

  const porCampo: Record<CampoFicha, number> = { rut: 0, telefono: 0, email: 0, contactoEmergencia: 0, calzado: 0, ropa: 0 };
  const conFaltantes: IngresoId[] = [];
  for (const i of vigentes) {
    const f = camposFaltantes(i.tecnico);
    if (f.length) conFaltantes.push(i.id);
    for (const c of f) porCampo[c]++;
  }

  const grupos = new Map<GrupoId, Ingreso[]>();
  for (const i of vigentes) grupos.set(i.grupoId, [...(grupos.get(i.grupoId) ?? []), i]);
  const porGrupo: FilaRrhhGrupo[] = [...grupos.entries()]
    .map(([grupoId, lista]) => {
      const a = lista.map((i) => anticipacionPreaviso(i, feriados));
      const ex = lista.filter(exigible);
      const ok = ex.filter((i) => i.tareas.contrato.estado === "ok").length;
      return {
        grupoId,
        diaD: lista[0].diaD,
        ordenes: lista.length,
        anticipacionPromedio: a.reduce((s, x) => s + x, 0) / a.length,
        anticipacionMinima: Math.min(...a),
        bajoMeta: a.filter((x) => x < META_ANTICIPACION_PREAVISO).length,
        contratosATiempo: ok,
        contratosExigibles: ex.length,
        pctContratos: pct(ok, ex.length),
        conDatosFaltantes: lista.filter((i) => camposFaltantes(i.tecnico).length > 0).length,
      };
    })
    .sort((x, y) => x.diaD.localeCompare(y.diaD) || x.grupoId.localeCompare(y.grupoId));

  return {
    ordenes: vigentes.length,
    anticipacion: {
      promedio: anticip.length ? anticip.reduce((s, x) => s + x, 0) / anticip.length : null,
      meta: META_ANTICIPACION_PREAVISO,
      cumplen,
      total: vigentes.length,
      pct: pAnt,
      nivel: nivel(pAnt),
    },
    contratos: {
      aTiempo,
      tarde: contratos.filter((i) => i.tareas.contrato.estado === "tarde").length,
      vencidos: contratos.filter((i) => i.tareas.contrato.estado === "vencida").length,
      exigibles: contratos.length,
      pct: pCont,
      nivel: nivel(pCont),
    },
    datosFaltantes: { ordenes: conFaltantes.length, ingresoIds: conFaltantes, porCampo },
    porEtapa,
    porGrupo,
  };
}
