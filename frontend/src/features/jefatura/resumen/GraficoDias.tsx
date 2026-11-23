/**
 * "Días hábiles hasta quedar operativo": SVG con curvas suaves del promedio (sólida) y del máximo
 * (punteada) por grupo de ingreso, líneas de meta D+5 y máximo D+10 (renderDiasChart del
 * prototipo, mismas medidas; estilo DISENO-VISUAL.md §3.3).
 */
import { BurbujaGrafico } from "@/components/graficos/BurbujaGrafico";
import { DefsGraficos, urlId, useIdsGraficos } from "@/components/graficos/DefsGraficos";
import { PuntoBrillo } from "@/components/graficos/PuntoBrillo";
import { areaBajo, caminoSuave, tramos } from "@/components/graficos/spline";
import { Vacio } from "@/components/Vacio";
import { MAX_DIAS_OPERATIVO, META_DIAS_OPERATIVO } from "@/domain/constantes";
import { fmt, fmtDecimal } from "@/domain/fechas";
import type { DiasGrupo } from "@/domain/metricas";
import css from "./resumen.module.css";

/** Medidas del prototipo: ancho, alto y márgenes izquierdo, derecho, superior e inferior. */
const W = 560;
const H = 230;
const L = 34;
const RT = 92;
const T = 16;
const B = 40;

/** Máximo del eje Y: al menos 12, y el promedio más alto redondeado a par + 2. */
export function maximoEje(filas: readonly DiasGrupo[]): number {
  return Math.max(12, Math.ceil(Math.max(0, ...filas.map((r) => r.promedio || 0)) / 2) * 2 + 2);
}

/** Tooltip de la columna de un grupo (mismo texto que el prototipo, con punto decimal). */
export function textoGrupo(r: DiasGrupo): string {
  return (
    `${r.grupo.nombre}\n${r.operativos} de ${r.tecnicos} operativos` +
    (r.promedio != null
      ? `\nPromedio: ${r.promedio.toFixed(1)} días hábiles\nMáximo: ${r.maximo} días`
      : "\nNingún técnico operativo aún")
  );
}

export function GraficoDias({ filas }: { filas: readonly DiasGrupo[] }) {
  const ids = useIdsGraficos();
  if (!filas.length) return <Vacio>Sin técnicos para los filtros elegidos.</Vacio>;

  const yMax = maximoEje(filas);
  const y = (v: number) => T + (H - T - B) * (1 - v / yMax);
  const bw = (W - L - RT) / filas.length;
  const cx = (i: number) => L + bw * i + bw / 2;
  const marcas: number[] = [];
  for (let v = 0; v <= yMax; v += 2) marcas.push(v);

  // Tramos continuos de cada serie; un punto suelto no dibuja trazo. El máximo se acota al eje
  // (maximoEje solo mira el promedio) para que la curva no salga del área del gráfico.
  const tramosProm = tramos(filas, (r, i) => (r.promedio == null ? null : { x: cx(i), y: y(r.promedio) })).filter(
    (t) => t.length > 1,
  );
  const tramosMax = tramos(filas, (r, i) => (r.maximo == null ? null : { x: cx(i), y: y(Math.min(r.maximo, yMax)) })).filter(
    (t) => t.length > 1,
  );

  // Grupo destacado: el de mayor promedio (punto brillante + burbuja en vez de etiqueta).
  let iDest = -1;
  filas.forEach((r, i) => {
    if (r.promedio != null && (iDest < 0 || r.promedio > (filas[iDest].promedio ?? -Infinity))) iDest = i;
  });
  const dest = iDest >= 0 ? filas[iDest] : null;

  return (
    <svg
      className="chart chart-ancho"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label="Días hábiles promedio hasta quedar operativo por grupo"
    >
      <DefsGraficos ids={ids} />
      {marcas.map((v) => (
        <g key={`eje-${v}`}>
          <line className="grid" x1={L} x2={W - RT} y1={y(v)} y2={y(v)} />
          <text x={L - 6} y={y(v) + 4} textAnchor="end">
            {v}
          </text>
        </g>
      ))}
      <line className="grid" x1={L} x2={W - RT} y1={y(0)} y2={y(0)} />
      <g aria-hidden="true">
        {tramosMax.map((t, k) => (
          <path key={`am-${k}`} d={areaBajo(t, y(0))} fill={urlId(ids.areaRosa)} />
        ))}
        {tramosProm.map((t, k) => (
          <path key={`ap-${k}`} d={areaBajo(t, y(0))} fill={urlId(ids.area)} />
        ))}
        {tramosMax.map((t, k) => (
          <path key={`lm-${k}`} className={css.serie2} d={caminoSuave(t)} />
        ))}
        {tramosProm.map((t, k) => (
          <path key={`lp-${k}`} className={css.serie1} d={caminoSuave(t)} />
        ))}
      </g>
      {filas.map((r, i) => (
        <g key={r.grupo.id}>
          {r.promedio != null ? (
            i === iDest ? null : (
              <>
                <circle className={css.puntoSerie1} cx={cx(i)} cy={y(r.promedio)} r={3} />
                <text className="lbl" x={cx(i)} y={y(r.promedio) - 10} textAnchor="middle">
                  {fmtDecimal(r.promedio)}
                </text>
              </>
            )
          ) : (
            <text x={cx(i)} y={y(0) - 8} textAnchor="middle">
              en curso
            </text>
          )}
          <text x={cx(i)} y={H - B + 16} textAnchor="middle">
            {fmt(r.grupo.diaD)}
          </text>
          <text x={cx(i)} y={H - B + 30} textAnchor="middle">
            {`${r.operativos}/${r.tecnicos} op.`}
          </text>
        </g>
      ))}
      <line className="ref" x1={L} x2={W - RT} y1={y(META_DIAS_OPERATIVO)} y2={y(META_DIAS_OPERATIVO)} />
      <text x={W - RT + 6} y={y(META_DIAS_OPERATIVO) + 4}>
        {`Meta D+${META_DIAS_OPERATIVO}`}
      </text>
      <line className="ref-crit" x1={L} x2={W - RT} y1={y(MAX_DIAS_OPERATIVO)} y2={y(MAX_DIAS_OPERATIVO)} />
      <text x={W - RT + 6} y={y(MAX_DIAS_OPERATIVO) + 4}>
        {`Máximo D+${MAX_DIAS_OPERATIVO}`}
      </text>
      {dest && dest.promedio != null ? (
        <>
          <PuntoBrillo x={cx(iDest)} y={y(dest.promedio)} ids={ids} />
          <BurbujaGrafico
            x={cx(iDest)}
            y={y(dest.promedio)}
            texto={fmtDecimal(dest.promedio)}
            ids={ids}
            xMin={L}
            xMax={W - RT}
          />
        </>
      ) : null}
      {filas.map((r, i) => (
        <rect
          key={`hit-${r.grupo.id}`}
          className="hit"
          x={L + bw * i}
          y={T}
          width={bw}
          height={H - T - B + 32}
          data-tip={textoGrupo(r)}
        />
      ))}
    </svg>
  );
}
