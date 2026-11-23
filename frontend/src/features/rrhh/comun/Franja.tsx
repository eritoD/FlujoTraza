/** Franja de aviso con ícono (crit / warn / ok / info). */
import type { ReactNode } from "react";
import css from "./comun.module.css";

export type NivelFranja = "crit" | "warn" | "ok" | "info";

function Icono({ nivel }: { nivel: NivelFranja }) {
  if (nivel === "ok") {
    return (
      <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5" />
        <path d="M5 8.2l2 2 4-4.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5" />
      <path d={nivel === "info" ? "M8 7.2v4M8 4.8v.2" : "M8 4.5v4.2M8 11.2v.2"} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function Franja({
  nivel,
  children,
  role,
  acciones,
}: {
  nivel: NivelFranja;
  children: ReactNode;
  role?: "alert" | "status";
  acciones?: ReactNode;
}) {
  return (
    <div className={css.franja} data-nivel={nivel} role={role}>
      <Icono nivel={nivel} />
      <div>{children}</div>
      {acciones ? <div className={css.franjaCerrar}>{acciones}</div> : null}
    </div>
  );
}
