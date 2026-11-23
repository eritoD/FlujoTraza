/**
 * Campo de formulario de RRHH: etiqueta, control, ayuda y error asociados con aria-describedby.
 * El control llega como función para recibir id, aria-invalid y aria-describedby ya armados.
 */
import type { ReactNode } from "react";
import css from "./comun.module.css";

export interface A11yCampo {
  id: string;
  "aria-invalid": boolean | undefined;
  "aria-describedby": string | undefined;
}

interface Props {
  id: string;
  etiqueta: ReactNode;
  error?: string;
  ayuda?: ReactNode;
  /** Muestra "(opcional)" junto a la etiqueta. */
  opcional?: boolean;
  /** Muestra "obligatorio" (asterisco con texto accesible). */
  obligatorio?: boolean;
  className?: string;
  children: (a11y: A11yCampo) => ReactNode;
}

export function CampoForm({ id, etiqueta, error, ayuda, opcional, obligatorio, className, children }: Props) {
  const idAyuda = ayuda ? `${id}-ayuda` : undefined;
  const idError = error ? `${id}-error` : undefined;
  const describedby = [idError, idAyuda].filter(Boolean).join(" ") || undefined;
  return (
    <div className={["field", css.campo, className].filter(Boolean).join(" ")} data-invalido={error ? "" : undefined}>
      <label htmlFor={id}>
        {etiqueta}
        {obligatorio ? (
          <span className={css.obligatorio} aria-hidden="true">
            {" "}*
          </span>
        ) : null}
        {opcional ? <span className={css.opcional}> (opcional)</span> : null}
      </label>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": describedby })}
      {error ? (
        <p id={idError} className={css.error}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="8" cy="8" r="7" fill="currentColor" />
            <path d="M8 4.5v4.2M8 11.2v.3" stroke="var(--surface)" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          {error}
        </p>
      ) : null}
      {ayuda ? (
        <p id={idAyuda} className={css.ayuda}>
          {ayuda}
        </p>
      ) : null}
    </div>
  );
}
