/**
 * Días hábiles sobre fechas ISO ("YYYY-MM-DD"). Port de addBD / bd / sameDay del prototipo.
 *
 * Se opera en UTC para no depender de la zona horaria del navegador. Lunes a viernes;
 * opcionalmente se excluye una lista de feriados (vacía en el mock, igual que el prototipo).
 */
import type { ISODate } from "./types";

const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const MES_LARGO = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
const DIA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const DIA_CORTO = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MS_DIA = 86_400_000;

/** Convierte "YYYY-MM-DD" a milisegundos UTC a medianoche. */
function aMs(f: ISODate): number {
  const [y, m, d] = f.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function desdeMs(ms: number): ISODate {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

/** true si es texto "YYYY-MM-DD" y una fecha de calendario real (rechaza "2026-09-31", "2026-02-30"). */
export function esFechaValida(f: unknown): f is ISODate {
  return typeof f === "string" && /^\d{4}-\d{2}-\d{2}$/.test(f) && desdeMs(aMs(f)) === f;
}

/** Lanza si la fecha no es válida: evita bucles infinitos al contar días hasta una fecha inexistente. */
function exigirFecha(f: ISODate, nombre: string): void {
  if (!esFechaValida(f)) throw new RangeError(`Fecha no válida en ${nombre}: "${f}"`);
}

/** Fecha ISO a partir de año, mes (1–12) y día. */
export function crearFecha(anio: number, mes: number, dia: number): ISODate {
  return desdeMs(Date.UTC(anio, mes - 1, dia));
}

export function sumarDias(f: ISODate, n: number): ISODate {
  return desdeMs(aMs(f) + n * MS_DIA);
}

/** Día de la semana: 0 = domingo … 6 = sábado. */
export function diaSemana(f: ISODate): number {
  return new Date(aMs(f)).getUTCDay();
}

export function esHabil(f: ISODate, feriados: readonly ISODate[] = []): boolean {
  const d = diaSemana(f);
  return d !== 0 && d !== 6 && !feriados.includes(f);
}

export function mismoDia(a: ISODate, b: ISODate): boolean {
  return a === b;
}

/** Avanza (n > 0) o retrocede (n < 0) n días hábiles. Con n = 0 devuelve la misma fecha. */
export function sumarHabiles(f: ISODate, n: number, feriados: readonly ISODate[] = []): ISODate {
  exigirFecha(f, "sumarHabiles");
  if (!Number.isInteger(n)) throw new RangeError(`sumarHabiles requiere un entero: ${n}`);
  const s = n < 0 ? -1 : 1;
  let c = Math.abs(n);
  let r = f;
  while (c > 0) {
    r = sumarDias(r, s);
    if (esHabil(r, feriados)) c--;
  }
  return r;
}

/** Días hábiles desde a hasta b, con signo (bd del prototipo). */
export function diasHabiles(a: ISODate, b: ISODate, feriados: readonly ISODate[] = []): number {
  if (a === b) return 0;
  exigirFecha(a, "diasHabiles");
  exigirFecha(b, "diasHabiles");
  const s = b > a ? 1 : -1;
  let n = 0;
  let r = a;
  while (r !== b) {
    r = sumarDias(r, s);
    if (esHabil(r, feriados)) n += s;
  }
  return n;
}

/** La mayor de varias fechas (ignora null). null si no hay ninguna. */
export function maxFecha(...fs: (ISODate | null | undefined)[]): ISODate | null {
  let m: ISODate | null = null;
  for (const f of fs) if (f && (m === null || f > m)) m = f;
  return m;
}

/** La menor de varias fechas (ignora null). null si no hay ninguna. */
export function minFecha(...fs: (ISODate | null | undefined)[]): ISODate | null {
  let m: ISODate | null = null;
  for (const f of fs) if (f && (m === null || f < m)) m = f;
  return m;
}

/** "12 nov". "—" si no hay fecha. */
export function fmt(f: ISODate | null | undefined): string {
  if (!f) return "—";
  const [, m, d] = f.split("-").map(Number);
  return `${d} ${MES[m - 1]}`;
}

/** "D", "D+5", "D−3" (signo menos tipográfico U+2212). */
export function fmtRel(n: number): string {
  return n === 0 ? "D" : n > 0 ? `D+${n}` : `D−${-n}`;
}

/** "jueves 12 de noviembre de 2026". */
export function fmtLargo(f: ISODate): string {
  const [y, m, d] = f.split("-").map(Number);
  return `${DIA[diaSemana(f)]} ${d} de ${MES_LARGO[m - 1]} de ${y}`;
}

/** "jueves". */
export function nombreDia(f: ISODate): string {
  return DIA[diaSemana(f)];
}

/** "vie 13 nov". */
export function fmtCorto(f: ISODate): string {
  return `${DIA_CORTO[diaSemana(f)]} ${fmt(f)}`;
}

/** Decimal con coma y un decimal: 7.84 → "7,8". */
export function fmtDecimal(n: number, decimales = 1): string {
  return n.toFixed(decimales).replace(".", ",");
}

/** Porcentaje redondeado; null si el divisor es 0 (pct del prototipo). */
export function pct(a: number, b: number): number | null {
  return b ? Math.round((a / b) * 100) : null;
}
