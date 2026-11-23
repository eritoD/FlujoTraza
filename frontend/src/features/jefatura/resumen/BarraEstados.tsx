/**
 * "Dónde están los técnicos": dona por estado y leyenda clicable (DISENO-VISUAL.md §3.4).
 * Clic en un segmento o en la leyenda filtra por ese estado y lleva a Seguimiento.
 */
import type { CSSProperties } from "react";
import { DefsGraficos, useIdsGraficos } from "@/components/graficos/DefsGraficos";
import { arcoAnillo, puntoPolar } from "@/components/graficos/spline";
import { ESTADOS_INGRESO } from "@/domain/constantes";
import type { EstadoIngresoDef, EstadoIngresoId, Ingreso } from "@/domain/types";
import css from "./resumen.module.css";

export interface ConteoEstado {
  estado: EstadoIngresoDef;
  n: number;
}

/** Cuenta los ingresos por estado, en el orden de la rampa (STATES del prototipo). */
export function contarEstados(base: readonly Ingreso[]): ConteoEstado[] {
  return ESTADOS_INGRESO.map((estado) => ({ estado, n: base.filter((t) => t.estado === estado.id).length }));
}

/** Tooltip de un segmento: "Operativo: 19 técnicos (51%)". */
export function textoSegmento(c: ConteoEstado, total: number): string {
  const tot = total || 1;
  return `${c.estado.nombre}: ${c.n} técnico${c.n > 1 ? "s" : ""} (${Math.round((c.n / tot) * 100)}%)`;
}

interface BarraEstadosProps {
  /** Ingresos filtrados sin aplicar el filtro de estado (filtered(true) del prototipo). */
  base: readonly Ingreso[];
  onElegir: (estado: EstadoIngresoId) => void;
}

/** Geometría de la dona (viewBox 200×200). */
const C = 100;
const R_EXT = 92;
const R_INT = 62;
const R_MED = 77;
const SEPARACION = 0.025;

export function BarraEstados({ base, onElegir }: BarraEstadosProps) {
  const ids = useIdsGraficos();
  const conteos = contarEstados(base);
  const conDatos = conteos.filter((c) => c.n);
  const total = base.length;
  const TAU = Math.PI * 2;

  let acum = 0;
  const segmentos = conDatos.map((c) => {
    const a0 = (acum / (total || 1)) * TAU;
    acum += c.n;
    const a1 = (acum / (total || 1)) * TAU;
    // Separación entre segmentos solo si hay más de uno (un solo estado cierra el anillo).
    const sep = conDatos.length > 1 ? SEPARACION / 2 : 0;
    return { c, a0: a0 + sep, a1: a1 - sep, pct: Math.round((c.n / (total || 1)) * 100) };
  });

  const resumen = conDatos.length
    ? `${total} técnicos: ${conDatos.map((c) => textoSegmento(c, total)).join(", ")}`
    : "Sin técnicos";

  return (
    <div className={css.estados}>
      <svg className={`chart ${css.dona}`} viewBox="0 0 200 200" role="img" aria-label={resumen}>
        <DefsGraficos ids={ids} />
        <circle cx={C} cy={C} r={R_MED} className={css.pista} />
        {segmentos.map(({ c, a0, a1, pct }) => {
          const medio = puntoPolar(C, C, R_MED, (a0 + a1) / 2);
          return (
            <g key={c.estado.id}>
              <path
                className={css.segmento}
                d={arcoAnillo(C, C, R_EXT, R_INT, a0, a1)}
                style={{ fill: `var(${c.estado.colorVar})`, color: `var(${c.estado.colorVar})` }}
                data-tip={textoSegmento(c, total)}
                data-estado={c.estado.id}
                onClick={() => onElegir(c.estado.id)}
              />
              {pct >= 6 ? (
                <text className={css.segmentoTxt} data-estado={c.estado.id} x={medio.x} y={medio.y} aria-hidden="true">
                  {`${pct}%`}
                </text>
              ) : null}
            </g>
          );
        })}
        <text className={css.total} x={C} y={C + 4} aria-hidden="true">
          {total}
        </text>
        <text className={css.totalSub} x={C} y={C + 22} aria-hidden="true">
          técnicos
        </text>
      </svg>
      <div className="legend">
        {conteos.map((c) => (
          <button key={c.estado.id} type="button" data-estado={c.estado.id} onClick={() => onElegir(c.estado.id)}>
            <span className="sw" style={{ "--sw": `var(${c.estado.colorVar})` } as CSSProperties} />
            <span className="lg-n">{c.estado.nombre}</span>
            <span className="lg-v">{c.n}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
