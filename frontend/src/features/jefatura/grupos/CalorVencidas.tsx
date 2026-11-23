/** Tabla "Tareas vencidas por grupo y área" con su leyenda (#heat de renderGrupos del prototipo). */
import { AREAS } from "@/domain/constantes";
import { nivel, statsArea } from "@/domain/metricas";
import type { Contexto } from "@/domain/types";
import type { FilaGrupo } from "./GruposPage";
import css from "./grupos.module.css";

export function CalorVencidas({ filas, contexto }: { filas: FilaGrupo[]; contexto: Contexto }) {
  return (
    <>
      <table className="heat">
        <thead>
          <tr>
            <th>Grupo</th>
            {AREAS.map((a) => (
              <th key={a.id} className="c">
                {a.nombre}
              </th>
            ))}
            <th className="c">Total</th>
          </tr>
        </thead>
        <tbody>
          {filas.map(({ grupo: c, miembros: m }) => {
            const live = m.filter((t) => t.estado !== "cancelado");
            let tot = 0;
            const celdas = AREAS.map((a) => {
              const s = statsArea(live, a.id, contexto.hoy);
              tot += s.venc;
              // 0 vencidas se ve neutro aunque el % a tiempo sea bajo (el % queda en el tooltip).
              const lv = !s.vencibles ? "none" : s.venc === 0 ? "cero" : nivel(s.pct);
              const tip =
                `${c.nombre} · ${a.nombre}\n${s.venc} vencidas · ${s.porVencer} por vencer\n` +
                (s.vencibles ? `${s.pct}% a tiempo (${s.onTime}/${s.vencibles})` : "Aún sin tareas con plazo cumplido");
              return (
                <td key={a.id} className="hc">
                  <span className={`cnt ${lv}`} data-tip={tip}>
                    {s.vencibles ? s.venc : "·"}
                  </span>
                </td>
              );
            });
            return (
              <tr key={c.id}>
                <td className="strong">{c.nombre}</td>
                {celdas}
                <td className="hc">
                  <span className={tot ? "crit-t" : "sub"}>{tot}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className={`marks-legend ${css.leyenda}`}>
        <span>
          <span className="hc">
            <span className="cnt ok">0</span>
          </span>
          90% o más a tiempo
        </span>
        <span>
          <span className="hc">
            <span className="cnt warn">0</span>
          </span>
          75 a 89%
        </span>
        <span>
          <span className="hc">
            <span className="cnt crit">0</span>
          </span>
          Menos de 75%
        </span>
        <span className="sub">· = sin tareas con plazo cumplido</span>
      </div>
    </>
  );
}
