import { Boton } from "@/components/Boton";
import css from "./solicitud.module.css";

/** Franja de error de una acción, con frase clara y botón para cerrarla. */
export function AvisoError({ mensaje, onCerrar }: { mensaje: string | null; onCerrar: () => void }) {
  if (!mensaje) return null;
  return (
    <div className={css.error} role="alert">
      <span>{mensaje}</span>
      <Boton variante="link" onClick={onCerrar}>
        Cerrar
      </Boton>
    </div>
  );
}
