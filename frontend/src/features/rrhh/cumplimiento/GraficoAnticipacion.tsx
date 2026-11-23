/**
 * Barras de anticipación promedio del pre-aviso por grupo (días hábiles), con la mínima del grupo como
 * punto y la meta (3) como línea de referencia. Bajo la meta, la barra va en color de aviso.
 */
import { META_ANTICIPACION_PREAVISO } from "@/domain/constantes";
import { fmt, fmtDecimal } from "@/domain/fechas";
import type { FilaRrhhGrupo } from "@/domain/rrhh";
import { marcasEje, topeEjeDias } from "../logica";
import css from "./cumplimiento.module.css";

const ANCHO = 640;
const ALTO = 250;
const M = { izq: 34, der: 52, arr: 18, aba: 40 };

export function GraficoAnticipacion({ filas }: { filas: readonly FilaRrhhGrupo[] }) {
  const tope = topeEjeDias(filas.flatMap((f) => [f.anticipacionPromedio, f.anticipacionMinima]));
  const marcas = marcasEje(tope);
  const w = ANCHO - M.izq - M.der;
  const h = ALTO - M.arr - M.aba;
  const y = (v: number) => M.arr + h - (Math.max(0, v) / tope) * h;
  const banda = filas.length ? w / filas.length : w;
  const anchoBarra = Math.min(46, banda * 0.55);
  const resumen = filas
    .map((f) => `D ${fmt(f.diaD)}: promedio ${fmtDecimal(f.anticipacionPromedio)}, mínima ${f.anticipacionMinima}`)
    .join("; ");

  return (
    <svg
      className={`chart chart-ancho ${css.grafico}`}
      viewBox={`0 0 ${ANCHO} ${ALTO}`}
      role="img"
      aria-label={`Anticipación del pre-aviso por grupo, en días hábiles. Meta: ${META_ANTICIPACION_PREAVISO}. ${resumen}.`}
    >
      {marcas.map((v) => (
        <g key={v}>
          <line className="grid" x1={M.izq} x2={ANCHO - M.der} y1={y(v)} y2={y(v)} />
          <text x={M.izq - 8} y={y(v) + 4} textAnchor="end">
            {v}
          </text>
        </g>
      ))}
      {filas.map((f, k) => {
        const cx = M.izq + banda * k + banda / 2;
        const bajo = f.anticipacionPromedio < META_ANTICIPACION_PREAVISO;
        return (
          <g key={f.grupoId}>
            <title>{`Ingreso ${fmt(f.diaD)} · ${f.ordenes} órdenes\nPromedio: ${fmtDecimal(f.anticipacionPromedio)} días hábiles\nMínima: ${f.anticipacionMinima} · bajo la meta: ${f.bajoMeta}`}</title>
            <rect
              className={bajo ? css.barraBajo : css.barra}
              x={cx - anchoBarra / 2}
              y={y(f.anticipacionPromedio)}
              width={anchoBarra}
              height={Math.max(1, y(0) - y(f.anticipacionPromedio))}
              rx={4}
            />
            <text className="lbl" x={cx} y={Math.min(y(f.anticipacionPromedio), y(f.anticipacionMinima) - 4) - 7} textAnchor="middle">
              {fmtDecimal(f.anticipacionPromedio)}
            </text>
            <circle className={css.minima} cx={cx} cy={y(f.anticipacionMinima)} r={4} />
            <text x={cx} y={ALTO - M.aba + 18} textAnchor="middle">
              {fmt(f.diaD)}
            </text>
            <text x={cx} y={ALTO - M.aba + 32} textAnchor="middle" className={css.ejeSub}>
              {f.ordenes} {f.ordenes === 1 ? "orden" : "órdenes"}
            </text>
          </g>
        );
      })}
      <line className="ref-crit" x1={M.izq} x2={ANCHO - M.der} y1={y(META_ANTICIPACION_PREAVISO)} y2={y(META_ANTICIPACION_PREAVISO)} />
      <text className={css.etiquetaMeta} x={ANCHO - M.der + 6} y={y(META_ANTICIPACION_PREAVISO) + 4} textAnchor="start">
        Meta {META_ANTICIPACION_PREAVISO}
      </text>
    </svg>
  );
}
