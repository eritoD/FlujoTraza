import type { PasoCaso } from "./modelo";
import css from "./acreditacion.module.css";

const MARCA = { hecho: "✓", actual: "●", alerta: "!", espera: "" } as const;
const TEXTO = { hecho: "completo", actual: "en curso", alerta: "con problema", espera: "en espera" } as const;

/** Recorrido completo de la persona, con el estado de cada paso. */
export function PasosCaso({ pasos }: { pasos: PasoCaso[] }) {
  return (
    <ol className={css.pasos} aria-label="Recorrido del caso">
      {pasos.map((p) => (
        <li key={p.id} className={css.paso} data-estado={p.estado}>
          <span className={css.pasoTop}>
            <span className={css.pasoMarca} aria-hidden="true">{MARCA[p.estado]}</span>
            <strong>{p.nombre}</strong>
          </span>
          <span className={css.pasoDetalle}>{p.detalle}</span>
          <span className={css.soloLector}>{TEXTO[p.estado]}</span>
        </li>
      ))}
    </ol>
  );
}

/** Versión compacta para la lista: un punto por paso. */
export function PuntosCaso({ pasos }: { pasos: PasoCaso[] }) {
  return (
    <span className={css.puntos} aria-hidden="true">
      {pasos.map((p) => <span key={p.id} className={css.punto} data-estado={p.estado} title={`${p.nombre}: ${p.detalle}`} />)}
    </span>
  );
}
