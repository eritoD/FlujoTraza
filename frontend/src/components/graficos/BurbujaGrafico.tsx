import { urlId, type IdsGraficos } from "./DefsGraficos";

/** Burbuja con degradado rosa→morado y puntero hacia (x, y), estilo "Max = 68". Decorativa: el dato
 *  también debe estar en el data-tip o en el aria-label del gráfico. xMin/xMax evitan que se salga. */
export function BurbujaGrafico({ x, y, texto, ids, xMin = -Infinity, xMax = Infinity }:
  { x: number; y: number; texto: string; ids: IdsGraficos; xMin?: number; xMax?: number }) {
  const w = Math.max(34, Math.round(texto.length * 6.8) + 18);
  const h = 22;
  const cx = Math.min(Math.max(x, xMin + w / 2), xMax - w / 2);
  const top = y - 12 - h;
  return (
    <g aria-hidden="true">
      <rect x={cx - w / 2} y={top} width={w} height={h} rx={6} fill={urlId(ids.burbuja)} />
      <path d={`M${x - 5},${top + h} L${x},${top + h + 6} L${x + 5},${top + h} Z`} fill={urlId(ids.burbuja)} />
      <text x={cx} y={top + 15} textAnchor="middle" className="burbuja-txt">{texto}</text>
    </g>
  );
}
