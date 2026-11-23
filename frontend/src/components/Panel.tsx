import type { ReactNode } from "react";

interface PanelProps {
  titulo: ReactNode;
  bajada?: ReactNode;
  /** Contenido a la derecha del encabezado (botones, filtros). */
  acciones?: ReactNode;
  children?: ReactNode;
  className?: string;
  /** Clase extra del cuerpo (.panel-b). */
  cuerpoClassName?: string;
  /** false para entregar el cuerpo sin el relleno de .panel-b. */
  conCuerpo?: boolean;
}

/** .panel del prototipo con encabezado (título y bajada) y cuerpo. */
export function Panel({ titulo, bajada, acciones, children, className, cuerpoClassName, conCuerpo = true }: PanelProps) {
  return (
    <div className={["panel", className].filter(Boolean).join(" ")}>
      <div className="panel-h">
        <div>
          <h2>{titulo}</h2>
          {bajada ? <p>{bajada}</p> : null}
        </div>
        {acciones}
      </div>
      {conCuerpo ? <div className={["panel-b", cuerpoClassName].filter(Boolean).join(" ")}>{children}</div> : children}
    </div>
  );
}
