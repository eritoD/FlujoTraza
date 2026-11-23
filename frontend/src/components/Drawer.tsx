/**
 * Panel lateral del prototipo (aside.drawer + .scrim): Escape y clic en el fondo cierran,
 * el foco entra al abrir (al elemento con [data-foco-inicial] o al primer botón) y vuelve
 * al elemento anterior al cerrar. La animación respeta prefers-reduced-motion (en prototipo.css).
 */
import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ocultarTooltip } from "./Tooltip";

interface DrawerProps {
  onCerrar: () => void;
  /** aria-label del panel, p. ej. "Ficha del técnico". */
  etiqueta: string;
  children: ReactNode;
}

export function Drawer({ onCerrar, etiqueta, children }: DrawerProps) {
  const ref = useRef<HTMLElement>(null);
  const cerrarRef = useRef(onCerrar);
  cerrarRef.current = onCerrar;

  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null;
    const enfocar = () => {
      const el = ref.current;
      if (!el) return;
      const destino = el.querySelector<HTMLElement>("[data-foco-inicial]") ?? el.querySelector<HTMLElement>("button");
      (destino ?? el).focus();
    };
    // Espera un cuadro: el contenido puede montarse después (consulta en curso).
    const raf = requestAnimationFrame(enfocar);
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") cerrarRef.current();
    };
    document.addEventListener("keydown", alTeclear);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", alTeclear);
      ocultarTooltip();
      if (previo && document.contains(previo)) previo.focus();
    };
  }, []);

  return createPortal(
    <>
      <div className="scrim" onClick={() => cerrarRef.current()} />
      <aside className="drawer" aria-label={etiqueta} role="dialog" aria-modal="true" ref={ref} tabIndex={-1}>
        {children}
      </aside>
    </>,
    document.body,
  );
}
