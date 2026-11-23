/** Franja de los cinco KPI del Resumen (renderResumen del prototipo, primera parte). */
import type { Kpi } from "@/domain/metricas";

/** KPI que se muestran como tarjetas héroe con degradado (DISENO-VISUAL.md §3.2). */
const HEROE: Partial<Record<Kpi["id"], "rosa" | "cian">> = { enProceso: "rosa", operativos: "cian" };

export function Kpis({ kpis }: { kpis: readonly Kpi[] }) {
  const orden = [...kpis.filter((k) => HEROE[k.id]), ...kpis.filter((k) => !HEROE[k.id])];
  return (
    <div className="kpis">
      {orden.map((k) => (
        <div key={k.id} className={k.alerta ? "kpi alert" : "kpi"} data-variante={HEROE[k.id]}>
          <span className="k-l">{k.etiqueta}</span>
          <span className="k-v">{k.valor}</span>
          <span className="k-s">{k.bajada}</span>
        </div>
      ))}
    </div>
  );
}
