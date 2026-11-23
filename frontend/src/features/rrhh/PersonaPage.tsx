import { useParams } from "react-router-dom";
import { EnConstruccion } from "@/app/EnConstruccion";

/** /rrhh/personas/:ingresoId — ficha de la persona (paquete R). */
export default function PersonaPage() {
  const { ingresoId } = useParams();
  return (
    <EnConstruccion titulo="Ficha de la persona">
      <p>Ingreso {ingresoId}</p>
    </EnConstruccion>
  );
}
