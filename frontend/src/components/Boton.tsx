import { forwardRef, type ButtonHTMLAttributes } from "react";

export interface BotonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** "normal" (.btn), "link" (.btn.link) o "primario" (.btn.primario, el único con fondo de acento). */
  variante?: "normal" | "link" | "primario";
  /** .btn.sm */
  pequeno?: boolean;
}

/** .btn del prototipo con sus variantes. */
export const Boton = forwardRef<HTMLButtonElement, BotonProps>(function Boton(
  { variante = "normal", pequeno, className, type = "button", ...resto },
  ref,
) {
  const clases = ["btn", pequeno && "sm", variante === "link" && "link", variante === "primario" && "primario", className]
    .filter(Boolean)
    .join(" ");
  return <button ref={ref} type={type} className={clases} {...resto} />;
});
