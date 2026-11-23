/**
 * Diálogo modal de RRHH sobre <dialog> nativo: showModal() deja inerte el resto de la página (el foco
 * queda atrapado dentro), Escape y el clic en el fondo cierran, y el foco vuelve al elemento que lo abrió.
 */
import { useEffect, useId, useRef, type ReactNode } from "react";
import css from "./comun.module.css";

interface Props {
  abierto: boolean;
  titulo: ReactNode;
  onCerrar: () => void;
  /** Bloquea el cierre por Escape o fondo mientras se guarda. */
  ocupado?: boolean;
  children: ReactNode;
}

export function Dialogo({ abierto, titulo, onCerrar, ocupado, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const previo = useRef<HTMLElement | null>(null);
  const idTitulo = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) {
      previo.current = document.activeElement as HTMLElement | null;
      d.showModal();
      d.querySelector<HTMLElement>("[data-foco-inicial]")?.focus();
    } else if (!abierto && d.open) {
      d.close();
      if (previo.current && document.contains(previo.current)) previo.current.focus();
    }
  }, [abierto]);

  return (
    <dialog
      ref={ref}
      className={css.dialogo}
      aria-labelledby={idTitulo}
      onCancel={(e) => {
        e.preventDefault();
        if (!ocupado) onCerrar();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !ocupado) onCerrar();
      }}
    >
      {abierto ? (
        <div className={css.dialogoCuerpo}>
          <h2 id={idTitulo}>{titulo}</h2>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}
