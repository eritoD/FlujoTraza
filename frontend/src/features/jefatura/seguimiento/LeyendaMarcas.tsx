/** Leyenda de marcas de la matriz (#marks-legend del prototipo). */
import { IconoCheck, MarcaEjemplo } from "@/components/MarcaTarea";
import type { EstadoTarea } from "@/domain/types";
import type { ReactNode } from "react";

const ITEMS: [EstadoTarea, ReactNode, string][] = [
  ["ok", <IconoCheck key="ok" />, "A tiempo"],
  ["tarde", <IconoCheck key="tarde" />, "Cerrada con atraso"],
  ["porvencer", "1d", "Por vencer"],
  ["vencida", "+2", "Vencida (días)"],
  ["pendiente", "", "Pendiente"],
  ["bloqueada", "···", "Espera otra tarea"],
];

export function LeyendaMarcas() {
  return (
    <div className="marks-legend">
      {ITEMS.map(([estado, icono, texto]) => (
        <span key={estado}>
          <MarcaEjemplo estado={estado}>{icono}</MarcaEjemplo>
          {texto}
        </span>
      ))}
    </div>
  );
}
