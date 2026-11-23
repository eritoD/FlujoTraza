import { type IdsGraficos } from "./DefsGraficos";

/** Punto destacado con halo tenue (decorativo; `ids` se conserva por contrato, ya sin filtro de brillo). */
export function PuntoBrillo({ x, y, r = 4.5, color = "var(--graf-1)" }:
  { x: number; y: number; ids: IdsGraficos; r?: number; color?: string }) {
  return (
    <g aria-hidden="true">
      <circle cx={x} cy={y} r={r * 2.4} style={{ fill: color, opacity: 0.12 }} />
      <circle cx={x} cy={y} r={r} style={{ fill: color, stroke: "var(--surface)", strokeWidth: 2 }} />
    </g>
  );
}
