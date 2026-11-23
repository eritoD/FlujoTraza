/**
 * "Pendientes por responsable": tareas vencidas o por vencer agrupadas por quien debe cerrarlas,
 * con "Copiar recordatorio" (renderResp y copyReminder del prototipo).
 */
import { useEffect, useRef, useState } from "react";
import { Vacio } from "@/components/Vacio";
import { copiarTexto } from "@/components/copiar";
import { useToast } from "@/components/Toast";
import { fmt } from "@/domain/fechas";
import { textoRecordatorio, type FilaPendientes } from "@/domain/metricas";
import type { Contexto } from "@/domain/types";

/** Duración del texto "Copiado" en el botón. */
const COPIADO_MS = 1800;

/** Tooltip de "Técnicos afectados": una línea por tarea. */
export function textoAfectados(fila: FilaPendientes): string {
  return fila.items
    .map(
      (it) =>
        `${it.ingreso.tecnico.nombre} · ${it.def.nombre} · ${
          it.tarea.estado === "vencida" ? `vencida hace ${it.tarea.atraso} d` : `vence ${fmt(it.tarea.plazo)}`
        }`,
    )
    .join("\n");
}

function BotonRecordatorio({ fila, contexto }: { fila: FilaPendientes; contexto: Contexto }) {
  const toast = useToast();
  const [copiado, setCopiado] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copiar = async () => {
    const ok = await copiarTexto(textoRecordatorio(fila, contexto));
    if (!ok) {
      toast("No se pudo copiar. Selecciona el texto manualmente.");
      return;
    }
    toast("Recordatorio copiado");
    setCopiado(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopiado(false), COPIADO_MS);
  };

  return (
    <button className="btn sm" type="button" onClick={() => void copiar()}>
      {copiado ? "Copiado" : "Copiar recordatorio"}
    </button>
  );
}

interface PendientesResponsableProps {
  filas: readonly FilaPendientes[];
  contexto: Contexto;
}

export function PendientesResponsable({ filas, contexto }: PendientesResponsableProps) {
  if (!filas.length) return <Vacio>No hay tareas vencidas ni por vencer con los filtros actuales.</Vacio>;
  return (
    <table>
      <thead>
        <tr>
          <th>Responsable</th>
          <th>Área</th>
          <th className="r">Vencidas</th>
          <th className="r">Por vencer</th>
          <th className="r">Mayor atraso</th>
          <th>Técnicos afectados</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        {filas.map((r) => (
          <tr key={`${r.responsableId}|${r.areaId}`}>
            <td className="strong">{r.responsable}</td>
            <td>{r.area}</td>
            <td className={r.vencidas ? "r num crit-t" : "r num"}>{r.vencidas}</td>
            <td className={r.porVencer ? "r num warn-t" : "r num"}>{r.porVencer}</td>
            <td className="r num">{r.mayorAtraso ? `${r.mayorAtraso} d` : "—"}</td>
            <td>
              <span data-tip={textoAfectados(r)}>
                {r.tecnicos.slice(0, 3).join(", ")}
                {r.tecnicos.length > 3 ? (
                  <>
                    {" "}
                    <span className="sub">y {r.tecnicos.length - 3} más</span>
                  </>
                ) : null}
              </span>
            </td>
            <td className="r">
              <BotonRecordatorio fila={r} contexto={contexto} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
