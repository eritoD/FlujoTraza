/** Tabla "Avance por grupo de ingreso" (#grupos-tbl de renderGrupos del prototipo). */
import type { MouseEvent } from "react";
import { BarraAvance } from "@/components/BarraAvance";
import { Boton } from "@/components/Boton";
import { AREAS, ESTADOS_INGRESO } from "@/domain/constantes";
import { diasHabiles, fmt, fmtRel } from "@/domain/fechas";
import { statsArea } from "@/domain/metricas";
import type { Contexto, GrupoId } from "@/domain/types";
import type { FilaGrupo } from "./GruposPage";

interface TablaGruposProps {
  filas: FilaGrupo[];
  contexto: Contexto;
  onVer: (grupoId: GrupoId) => void;
}

export function TablaGrupos({ filas, contexto, onVer }: TablaGruposProps) {
  return (
    <table>
      <thead>
        <tr>
          <th>Grupo</th>
          <th>Día D</th>
          <th className="r">Técnicos</th>
          <th>Distribución por estado</th>
          <th className="r">Avance</th>
          <th className="r">Operativos</th>
          <th className="r">Vencidas</th>
          <th>Área más atrasada</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {filas.map(({ grupo: c, miembros: m }) => {
          const live = m.filter((t) => t.estado !== "cancelado");
          const av = live.length ? Math.round(live.reduce((s, t) => s + t.resumen.avance, 0) / live.length) : 0;
          const ops = live.filter((t) => t.estado === "operativo").length;
          const v = live.reduce((s, t) => s + t.resumen.nVencidas, 0);
          const peor = AREAS.map((a) => ({ a, s: statsArea(live, a.id, contexto.hoy) }))
            .filter((x) => x.s.venc)
            .sort((x, y) => y.s.venc - x.s.venc)[0];
          const dd = diasHabiles(c.diaD, contexto.hoy, contexto.feriados);
          const seg = ESTADOS_INGRESO.map((s) => ({ s, n: m.filter((t) => t.estado === s.id).length })).filter((x) => x.n);
          const ver = (e: MouseEvent) => {
            e.stopPropagation();
            onVer(c.id);
          };
          return (
            <tr key={c.id} className="click" onClick={ver}>
              <td className="strong">{c.nombre}</td>
              <td>
                <span className="num">{fmt(c.diaD)}</span> <span className="sub">{dd < 0 ? `en ${-dd} d` : fmtRel(dd)}</span>
              </td>
              <td className="r num">{m.length}</td>
              <td>
                <div className="minstack">
                  {seg.map((x) => (
                    <div key={x.s.id} style={{ flex: x.n, background: `var(${x.s.colorVar})` }} data-tip={`${x.s.nombre}: ${x.n}`} />
                  ))}
                </div>
              </td>
              <td className="r">
                <BarraAvance avance={av} texto={`${av}%`} textoClassName="num" style={{ justifyContent: "flex-end" }} />
              </td>
              <td className="r num">
                {ops}/{live.length}
              </td>
              <td className={`r num ${v ? "crit-t" : "sub"}`}>{v || "0"}</td>
              <td>
                {peor ? (
                  <>
                    {peor.a.nombre} <span className="sub">({peor.s.venc})</span>
                  </>
                ) : (
                  <span className="sub">—</span>
                )}
              </td>
              <td className="r">
                <Boton pequeno onClick={ver}>
                  Ver técnicos
                </Boton>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
