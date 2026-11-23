import type { CSSProperties, ReactNode } from "react";

interface CampoProps {
  etiqueta: ReactNode;
  /** id del control (select o input) para asociar la etiqueta. */
  htmlFor: string;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/** .field del prototipo: etiqueta en mayúsculas pequeñas sobre un select o input. */
export function Campo({ etiqueta, htmlFor, children, className, style }: CampoProps) {
  return (
    <div className={["field", className].filter(Boolean).join(" ")} style={style}>
      <label htmlFor={htmlFor}>{etiqueta}</label>
      {children}
    </div>
  );
}
