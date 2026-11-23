import type { CSSProperties, ReactNode } from "react";

interface BarraAvanceProps {
  /** 0–100. */
  avance: number;
  /** Texto a la derecha de la barra ("9/15", "62%"). */
  texto?: ReactNode;
  /** Clase del texto (por defecto "num sub", como en la matriz). */
  textoClassName?: string;
  style?: CSSProperties;
}

/** .avance del prototipo: barra corta más texto. */
export function BarraAvance({ avance, texto, textoClassName = "num sub", style }: BarraAvanceProps) {
  return (
    <div className="avance" style={style}>
      <div className="bar">
        <div style={{ width: `${avance}%` }} />
      </div>
      {texto !== undefined ? <span className={textoClassName}>{texto}</span> : null}
    </div>
  );
}
