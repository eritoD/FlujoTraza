import { Link } from "react-router-dom";
import { Panel } from "@/components/Panel";

/** Página 404. */
export default function NoEncontrado() {
  return (
    <main className="wrap">
      <Panel titulo="Página no encontrada" bajada="La dirección no corresponde a ninguna vista de Traza Ingresos.">
        <p>
          <Link to="/">Volver al inicio</Link>
        </p>
      </Panel>
    </main>
  );
}
