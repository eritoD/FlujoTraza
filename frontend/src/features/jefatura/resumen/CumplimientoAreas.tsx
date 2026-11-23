/**
 * "Cumplimiento por área": barra por área con la meta del 90 %, porcentaje, vencidas y atraso promedio.
 * Clic en el número de vencidas filtra por esa área y lleva a Seguimiento.
 */
import { Fragment } from "react";
import { AREAS, META_CUMPLIMIENTO } from "@/domain/constantes";
import { fmtDecimal } from "@/domain/fechas";
import { nivel, statsArea, type StatsArea } from "@/domain/metricas";
import type { Area, AreaId, ISODate, Ingreso } from "@/domain/types";

/** Tooltip de la barra de un área (mismo texto que el prototipo, con punto decimal). */
export function textoArea(area: Area, s: StatsArea): string {
  return `${area.nombre}\n${s.onTime} de ${s.vencibles} tareas a tiempo\n${s.venc} vencidas · ${s.porVencer} por vencer\nAtraso promedio: ${s.avgLate.toFixed(1)} días hábiles`;
}

interface CumplimientoAreasProps {
  /** Ingresos vigentes (sin cancelados) ya filtrados. */
  live: readonly Ingreso[];
  hoy: ISODate;
  onElegirArea: (area: AreaId) => void;
}

export function CumplimientoAreas({ live, hoy, onElegirArea }: CumplimientoAreasProps) {
  return (
    <div className="bars">
      <span className="h">Área</span>
      <span className="h">A tiempo</span>
      <span className="h r">%</span>
      <span className="h r">Vencidas</span>
      <span className="h r hide-s">Atraso prom.</span>
      {AREAS.map((a) => {
        const s = statsArea(live, a.id, hoy);
        const lv = nivel(s.pct);
        const claseNivel = lv === "crit" ? "crit-t" : lv === "warn" ? "warn-t" : "";
        return (
          <Fragment key={a.id}>
            <span className="strong">{a.nombre}</span>
            <div className="track" data-tip={textoArea(a, s)}>
              <div className="fill" data-nivel={lv} style={{ width: `${s.pct || 0}%` }} />
              <span className="goal" style={{ left: `${META_CUMPLIMIENTO}%` }} />
            </div>
            <span className={["r num", claseNivel].filter(Boolean).join(" ")}>
              {s.pct == null ? "—" : `${s.pct}%`}
            </span>
            <span className="r num">
              {s.venc ? (
                <button className="btn link crit-t" type="button" data-area={a.id} onClick={() => onElegirArea(a.id)}>
                  {s.venc}
                </button>
              ) : (
                "0"
              )}
            </span>
            <span className="r num sub hide-s">
              {s.avgLate ? `${fmtDecimal(s.avgLate)} d` : "—"}
            </span>
          </Fragment>
        );
      })}
    </div>
  );
}
