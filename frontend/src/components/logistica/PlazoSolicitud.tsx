import { fmtCorto, fmtRel } from "@/domain/fechas";
import type { PlazoSolicitud as Plazo } from "@/domain/types";
import css from "./logistica.module.css";

interface PlazoProps {
  plazo: Plazo;
  /** Texto principal en tamaño grande (bandeja). */
  grande?: boolean;
  /** Muestra debajo la fecha límite ("vie 13 nov · D−1"). */
  conFecha?: boolean;
}

/** "Quedan 3 días hábiles" con color de semáforo y, opcionalmente, la fecha límite. */
export function PlazoSolicitud({ plazo, grande, conFecha = true }: PlazoProps) {
  return (
    <div className={css.plazo}>
      <span className={[css.plazoTexto, grande && css.grande].filter(Boolean).join(" ")} data-semaforo={plazo.semaforo ?? "none"}>
        {plazo.texto}
      </span>
      {conFecha ? (
        <span className={css.fecha}>
          {fmtCorto(plazo.fecha)} · <span className="mono">{fmtRel(plazo.offset)}</span>
        </span>
      ) : null}
    </div>
  );
}
