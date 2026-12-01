import type { ReactNode } from "react";
import css from "./acreditacion.module.css";

interface Dato { etiqueta: string; valor: number; ayuda: string; nivel?: "crit" | "warn" | "ok"; filtro?: () => void; activo?: boolean }

/** Tablero con lo que Acreditación debe mirar primero. */
export function ResumenAcreditacion({ datos }: { datos: Dato[] }) {
  return (
    <ul className={css.resumen} aria-label="Resumen de acreditación">
      {datos.map((d) => {
        const contenido: ReactNode = (
          <>
            <span className={css.cifra} data-nivel={d.valor > 0 ? d.nivel : undefined}>{d.valor}</span>
            <span className={css.resumenTexto}><strong>{d.etiqueta}</strong><span>{d.ayuda}</span></span>
          </>
        );
        return (
          <li key={d.etiqueta}>
            {d.filtro
              ? <button type="button" className={css.tarjeta} aria-pressed={d.activo} onClick={d.filtro}>{contenido}</button>
              : <div className={css.tarjeta}>{contenido}</div>}
          </li>
        );
      })}
    </ul>
  );
}
