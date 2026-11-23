import { ETIQUETA_ESTADO_SOLICITUD } from "@/domain/constantes";
import type { EstadoSolicitud as Estado } from "@/domain/types";
import css from "./logistica.module.css";

/** Etiqueta de etapa de la solicitud ("Nueva", "En preparación", "Lista para entrega"…). */
export function EstadoSolicitud({ estado }: { estado: Estado }) {
  return (
    <span className={css.etapa} data-estado={estado}>
      {ETIQUETA_ESTADO_SOLICITUD[estado]}
    </span>
  );
}
