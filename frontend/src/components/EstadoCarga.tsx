import { ApiError } from "@/services/api";
import { Boton } from "./Boton";

/** Mensaje claro para un error de la capa de servicios. */
export function mensajeDeError(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  if (e instanceof Error && e.message) return e.message;
  return "Ocurrió un error inesperado.";
}

interface EstadoCargaProps {
  /** Error de la consulta; sin error se muestra "Cargando…". */
  error?: unknown;
  onReintentar?: () => void;
  /** Texto mientras carga. */
  texto?: string;
}

/** Cargando / error con reintento para consultas. */
export function EstadoCarga({ error, onReintentar, texto = "Cargando…" }: EstadoCargaProps) {
  if (!error) {
    return (
      <div className="estado-carga" role="status" aria-live="polite">
        {texto}
      </div>
    );
  }
  return (
    <div className="estado-carga" role="alert">
      <span>No se pudieron cargar los datos. {mensajeDeError(error)}</span>
      {onReintentar ? (
        <Boton pequeno onClick={onReintentar}>
          Reintentar
        </Boton>
      ) : null}
    </div>
  );
}
