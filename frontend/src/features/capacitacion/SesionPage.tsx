import { useParams } from "react-router-dom";
import { EnConstruccion } from "@/app/EnConstruccion";

/** /capacitacion/sesiones/:sesionId — detalle de sesión y asistencia (paquete K). */
export default function SesionPage() {
  const { sesionId } = useParams();
  return (
    <EnConstruccion titulo="Sesión de curso">
      <p>Sesión {sesionId}</p>
    </EnConstruccion>
  );
}
