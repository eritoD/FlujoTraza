import { ESTADO_INGRESO_POR_ID } from "@/domain/constantes";
import type { EstadoIngresoId } from "@/domain/types";

/** Píldora de estado del ingreso con el color de la rampa (statePill del prototipo). */
export function EstadoIngreso({ estado }: { estado: EstadoIngresoId }) {
  const s = ESTADO_INGRESO_POR_ID[estado];
  return (
    <span className="state">
      <i style={{ background: `var(${s.colorVar})` }} />
      {s.nombre}
    </span>
  );
}
