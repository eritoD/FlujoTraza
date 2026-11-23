import type { HTMLAttributes, ReactNode } from "react";
import type { Nivel } from "@/domain/types";

interface ChipProps extends HTMLAttributes<HTMLSpanElement> {
  nivel: Nivel;
  children: ReactNode;
}

/** .chip ok / warn / crit / neutral del prototipo. */
export function Chip({ nivel, children, className, ...resto }: ChipProps) {
  return (
    <span className={["chip", nivel, className].filter(Boolean).join(" ")} {...resto}>
      {children}
    </span>
  );
}
