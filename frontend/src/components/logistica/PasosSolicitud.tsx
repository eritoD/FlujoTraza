import { ETAPAS_SOLICITUD, ETIQUETA_ESTADO_SOLICITUD } from "@/domain/constantes";
import { fmt } from "@/domain/fechas";
import type { EstadoSolicitud, ISODate } from "@/domain/types";
import css from "./logistica.module.css";

interface PasosProps {
  estado: EstadoSolicitud;
  /** Fecha bajo cada etapa ya alcanzada (opcional). */
  fechas?: Partial<Record<EstadoSolicitud, ISODate | null>>;
}

/** Las cinco etapas de la solicitud en línea, reutilizando .steps del prototipo. */
export function PasosSolicitud({ estado, fechas = {} }: PasosProps) {
  const actual = ETAPAS_SOLICITUD.indexOf(estado);
  return (
    <div className={`steps ${css.pasos}`} aria-label={`Etapa actual: ${ETIQUETA_ESTADO_SOLICITUD[estado]}`}>
      {ETAPAS_SOLICITUD.map((e, i) => {
        const clase = actual < 0 ? "" : i < actual ? "done" : i === actual ? "cur" : "";
        const f = fechas[e];
        return (
          <div key={e} className={clase} aria-current={i === actual ? "step" : undefined}>
            {ETIQUETA_ESTADO_SOLICITUD[e]}
            <small>{i <= actual && f ? fmt(f) : " "}</small>
          </div>
        );
      })}
    </div>
  );
}
