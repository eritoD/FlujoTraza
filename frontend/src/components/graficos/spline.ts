export interface Punto { x: number; y: number }

const n = (v: number) => Math.round(v * 100) / 100;

/** Curva cúbica monótona (Fritsch–Carlson): pasa por todos los puntos sin sobrepasarlos. x creciente.
 *  0 puntos → "", 1 → "M", 2 → recta. */
export function caminoSuave(puntos: readonly Punto[]): string {
  const p = puntos;
  if (!p.length) return "";
  if (p.length === 1) return `M${n(p[0].x)},${n(p[0].y)}`;
  if (p.length === 2) return `M${n(p[0].x)},${n(p[0].y)} L${n(p[1].x)},${n(p[1].y)}`;
  const k = p.length;
  const h: number[] = [];
  const d: number[] = [];
  for (let i = 0; i < k - 1; i++) {
    h.push(p[i + 1].x - p[i].x);
    d.push(h[i] === 0 ? 0 : (p[i + 1].y - p[i].y) / h[i]);
  }
  const m: number[] = [d[0]];
  for (let i = 1; i < k - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  m.push(d[k - 2]);
  for (let i = 0; i < k - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  let out = `M${n(p[0].x)},${n(p[0].y)}`;
  for (let i = 0; i < k - 1; i++) {
    const c = h[i] / 3;
    out += ` C${n(p[i].x + c)},${n(p[i].y + m[i] * c)} ${n(p[i + 1].x - c)},${n(p[i + 1].y - m[i + 1] * c)} ${n(p[i + 1].x)},${n(p[i + 1].y)}`;
  }
  return out;
}

/** Área cerrada entre la curva suave y la línea base yBase. Menos de 2 puntos → "". */
export function areaBajo(puntos: readonly Punto[], yBase: number): string {
  if (puntos.length < 2) return "";
  const a = puntos[0];
  const z = puntos[puntos.length - 1];
  return `${caminoSuave(puntos)} L${n(z.x)},${n(yBase)} L${n(a.x)},${n(yBase)} Z`;
}

/** Corta una serie en tramos continuos: cada null (dato faltante) termina el tramo actual. */
export function tramos<T>(items: readonly T[], punto: (item: T, i: number) => Punto | null): Punto[][] {
  const out: Punto[][] = [];
  let actual: Punto[] = [];
  items.forEach((it, i) => {
    const p = punto(it, i);
    if (p) actual.push(p);
    else if (actual.length) { out.push(actual); actual = []; }
  });
  if (actual.length) out.push(actual);
  return out;
}

/** Punto en coordenadas polares: ángulo en radianes, 0 = las 12 en punto, sentido horario. */
export function puntoPolar(cx: number, cy: number, r: number, ang: number): Punto {
  return { x: cx + r * Math.sin(ang), y: cy - r * Math.cos(ang) };
}

/** Segmento de dona entre los ángulos a0 y a1 (radianes, mismo origen que puntoPolar). Admite el círculo completo. */
export function arcoAnillo(cx: number, cy: number, rExt: number, rInt: number, a0: number, a1: number): string {
  const TAU = Math.PI * 2;
  if (a1 - a0 >= TAU - 1e-6) {
    const mid = a0 + Math.PI;
    return `${arcoAnillo(cx, cy, rExt, rInt, a0, mid)} ${arcoAnillo(cx, cy, rExt, rInt, mid, a0 + TAU - 1e-6)}`;
  }
  const g = a1 - a0 > Math.PI ? 1 : 0;
  const o0 = puntoPolar(cx, cy, rExt, a0);
  const o1 = puntoPolar(cx, cy, rExt, a1);
  const i1 = puntoPolar(cx, cy, rInt, a1);
  const i0 = puntoPolar(cx, cy, rInt, a0);
  return `M${n(o0.x)},${n(o0.y)} A${rExt},${rExt} 0 ${g} 1 ${n(o1.x)},${n(o1.y)} L${n(i1.x)},${n(i1.y)} A${rInt},${rInt} 0 ${g} 0 ${n(i0.x)},${n(i0.y)} Z`;
}
