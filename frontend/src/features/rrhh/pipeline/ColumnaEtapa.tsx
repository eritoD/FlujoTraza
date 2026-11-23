/** Columna del tablero: una etapa con su contador y sus tarjetas. */
import { ETAPAS_RRHH } from "@/domain/constantes";
import type { Contexto, EtapaRrhh, Ingreso } from "@/domain/types";
import { TarjetaOrden } from "./TarjetaOrden";
import css from "./pipeline.module.css";

export function ColumnaEtapa({
  etapa,
  ingresos,
  contexto,
  solo,
}: {
  etapa: EtapaRrhh;
  ingresos: Ingreso[];
  contexto: Contexto;
  solo?: boolean;
}) {
  const def = ETAPAS_RRHH.find((e) => e.id === etapa)!;
  const idTitulo = `col-${etapa}`;
  return (
    <section className={css.columna} aria-labelledby={idTitulo} data-etapa={etapa}>
      <header className={css.columnaCab}>
        <h2 id={idTitulo}>
          {def.nombre} <span className={css.contador}>{ingresos.length}</span>
        </h2>
        <p>{def.descripcion}</p>
      </header>
      {ingresos.length ? (
        <ul className={css.tarjetas} data-solo={solo ? "" : undefined}>
          {ingresos.map((i) => (
            <li key={i.id}>
              <TarjetaOrden ingreso={i} contexto={contexto} />
            </li>
          ))}
        </ul>
      ) : (
        <p className={css.columnaVacia}>Sin órdenes en esta etapa.</p>
      )}
    </section>
  );
}
