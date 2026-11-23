/**
 * Generador de azar determinista del prototipo (mulberry32), con sus ayudas ri y pick.
 *
 * Hay dos flujos independientes (ARQUITECTURA.md §4.3):
 * - SEMILLA_INGRESOS (20261112): el mismo del prototipo. Lo usa solo generarIngresos.ts y en el
 *   mismo orden de llamadas; cualquier llamada extra cambia los números aprobados.
 * - SEMILLA_LOGISTICA (20261113): todo dato nuevo (tallas, estado inicial de solicitudes, stock).
 * - SEMILLA_PERSONAS (20261114): v2, ficha del técnico (RUT, contacto, preocupacional…).
 * - SEMILLA_CAPACITACION (20261115): v2, sesiones de curso y asistencia.
 */

export const SEMILLA_INGRESOS = 20261112;
export const SEMILLA_LOGISTICA = 20261113;
export const SEMILLA_PERSONAS = 20261114;
export const SEMILLA_CAPACITACION = 20261115;

export interface Azar {
  /** Número en [0, 1). */
  rnd(): number;
  /** Entero entre a y b, ambos incluidos. */
  ri(a: number, b: number): number;
  /** Elemento al azar de una lista. */
  pick<T>(a: readonly T[]): T;
}

export function crearAzar(semilla: number): Azar {
  let seed = semilla;
  // Copia literal de la función rnd del prototipo.
  const rnd = (): number => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const ri = (a: number, b: number): number => a + Math.floor(rnd() * (b - a + 1));
  const pick = <T,>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)];
  return { rnd, ri, pick };
}
