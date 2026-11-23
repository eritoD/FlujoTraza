import type { ReactNode } from "react";

/** .empty del prototipo. */
export function Vacio({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
