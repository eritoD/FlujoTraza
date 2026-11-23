/** "Cumplimiento del flujo": las seis reglas del proceso (renderRules del prototipo). */
import type { ReglaFlujo } from "@/domain/metricas";
import css from "./resumen.module.css";

export function textoRegla(r: ReglaFlujo): string {
  return `${r.titulo}: ${r.pct == null ? "sin casos" : `${r.pct}% cumple`}`;
}

export function ReglasFlujo({ reglas }: { reglas: readonly ReglaFlujo[] }) {
  return (
    <div className="rules">
      {reglas.map((r) => (
        <div key={r.id} className="rule">
          <div>
            <div className="t">{r.titulo}</div>
            <div className="d">{r.descripcion}</div>
          </div>
          <div className="num r">
            <span className="strong">{r.total ? `${r.cumple}/${r.total}` : "—"}</span>
          </div>
          <div className="mini" data-tip={textoRegla(r)}>
            {/* Mini anillo: en el prototipo, sin casos usa el rojo (el arco queda en 0 %). */}
            <svg viewBox="0 0 36 36" className={css.miniAnillo} aria-hidden="true">
              <circle cx={18} cy={18} r={14} className={css.miniPista} />
              <circle
                cx={18}
                cy={18}
                r={14}
                pathLength={100}
                className={css.miniArco}
                data-nivel={r.nivel}
                strokeDasharray={`${r.pct || 0} 100`}
                transform="rotate(-90 18 18)"
              />
            </svg>
          </div>
          <div className="r">
            <span className={`chip ${r.nivel}`}>{r.pct == null ? "Sin casos" : `${r.pct}%`}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
