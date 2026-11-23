/**
 * Proveedor único de tooltips: escucha [data-tip] en todo el documento, igual que el prototipo
 * (mouseover, mousemove con reposicionamiento en los bordes, se oculta al hacer scroll).
 */
import { useEffect, useRef, type ReactNode } from "react";

let ocultarGlobal: () => void = () => {};

/** Oculta el tooltip visible (p. ej. al cerrar un panel). */
export function ocultarTooltip(): void {
  ocultarGlobal();
}

export function TooltipProvider({ children }: { children: ReactNode }) {
  const tipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tip = tipRef.current;
    if (!tip) return;
    const ocultar = () => {
      tip.hidden = true;
    };
    ocultarGlobal = ocultar;
    const alPasar = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.("[data-tip]");
      if (!el) {
        ocultar();
        return;
      }
      tip.textContent = el.getAttribute("data-tip");
      tip.hidden = false;
    };
    const alMover = (e: MouseEvent) => {
      if (tip.hidden) return;
      const r = tip.getBoundingClientRect();
      let x = e.clientX + 14;
      let y = e.clientY + 14;
      if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 14;
      if (y + r.height > innerHeight - 8) y = e.clientY - r.height - 14;
      tip.style.left = Math.max(8, x) + "px";
      tip.style.top = Math.max(8, y) + "px";
    };
    document.addEventListener("mouseover", alPasar);
    document.addEventListener("mousemove", alMover);
    document.addEventListener("scroll", ocultar, true);
    return () => {
      document.removeEventListener("mouseover", alPasar);
      document.removeEventListener("mousemove", alMover);
      document.removeEventListener("scroll", ocultar, true);
      ocultarGlobal = () => {};
    };
  }, []);

  return (
    <>
      {children}
      <div id="tip" ref={tipRef} hidden role="tooltip" />
    </>
  );
}
