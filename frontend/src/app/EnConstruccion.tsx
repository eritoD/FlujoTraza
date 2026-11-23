import type { ReactNode } from "react";
import { Panel } from "@/components/Panel";

/** Página esqueleto (fase 1 de v2): la reemplaza el paquete dueño de la vista. */
export function EnConstruccion({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <Panel titulo={titulo} bajada="En construcción">
      {children ?? <p>Esta sección estará disponible pronto.</p>}
    </Panel>
  );
}
