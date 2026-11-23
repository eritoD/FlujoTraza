import type { Ingreso } from "@/domain/types";
import { Chip } from "./Chip";

/** Chip de semáforo del ingreso (semChip del prototipo). */
export function SemaforoIngreso({ ingreso }: { ingreso: Ingreso }) {
  const { semaforo, nVencidas } = ingreso.resumen;
  if (!semaforo) return <Chip nivel="neutral">{ingreso.estado === "operativo" ? "Completo" : "Cancelado"}</Chip>;
  if (semaforo === "crit") return <Chip nivel="crit">{`${nVencidas} vencida${nVencidas > 1 ? "s" : ""}`}</Chip>;
  if (semaforo === "warn") return <Chip nivel="warn">Por vencer</Chip>;
  return <Chip nivel="ok">Al día</Chip>;
}
