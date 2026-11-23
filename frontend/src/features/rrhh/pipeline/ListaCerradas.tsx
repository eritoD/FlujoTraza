/** Órdenes ingresadas o canceladas: lista compacta plegable bajo el tablero. */
import { Link } from "react-router-dom";
import { Chip } from "@/components/Chip";
import { EstadoIngreso } from "@/components/EstadoIngreso";
import { ETAPAS_RRHH } from "@/domain/constantes";
import { fmt } from "@/domain/fechas";
import { camposFaltantes } from "@/domain/rrhh";
import type { Contexto, EtapaRrhh, Ingreso } from "@/domain/types";
import { nombreGrupo, nombreProyecto } from "../comun/apoyo";
import { useFiltrosRrhh } from "../comun/useFiltrosRrhh";
import { textoCampos } from "../logica";
import css from "./pipeline.module.css";

interface Props {
  etapa: EtapaRrhh;
  ingresos: Ingreso[];
  contexto: Contexto;
  abierta: boolean;
  /** Sin función, la lista queda siempre abierta (filtro de etapa o búsqueda activa). */
  onAlternar?: () => void;
}

export function ListaCerradas({ etapa, ingresos, contexto: ctx, abierta, onAlternar }: Props) {
  const { hrefTecnico } = useFiltrosRrhh();
  const def = ETAPAS_RRHH.find((e) => e.id === etapa)!;
  const idLista = `lista-${etapa}`;
  const titulo = (
    <>
      {def.nombre} <span className={css.contador}>{ingresos.length}</span>
      <span className={css.listaDesc}>{def.descripcion}</span>
    </>
  );
  return (
    <section className={`panel ${css.lista}`} aria-label={def.nombre}>
      <h2 className={css.listaCab}>
        {onAlternar ? (
          <button type="button" aria-expanded={abierta} aria-controls={idLista} onClick={onAlternar}>
            <svg viewBox="0 0 16 16" aria-hidden="true" data-abierta={abierta ? "" : undefined}>
              <path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {titulo}
          </button>
        ) : (
          <span>{titulo}</span>
        )}
      </h2>
      {abierta ? (
        <div id={idLista} className="tbl-wrap">
          {ingresos.length ? (
            <table className={css.tablaCerradas}>
              <thead>
                <tr>
                  <th>Persona</th>
                  <th>Proyecto</th>
                  <th>Grupo</th>
                  <th>Día D</th>
                  <th>Estado</th>
                  <th>Ficha</th>
                </tr>
              </thead>
              <tbody>
                {ingresos.map((i) => {
                  const f = camposFaltantes(i.tecnico);
                  return (
                    <tr key={i.id}>
                      <td>
                        <Link to={hrefTecnico(i.id)} className="strong">
                          {i.tecnico.nombre}
                        </Link>
                        <div className="sub">{i.tecnico.cargo}</div>
                      </td>
                      <td>{nombreProyecto(ctx, i.proyectoId)}</td>
                      <td className="sub">{nombreGrupo(ctx, i.grupoId)}</td>
                      <td className="num">{fmt(i.diaD)}</td>
                      <td>
                        <EstadoIngreso estado={i.estado} />
                        {i.cancelado && i.motivoCancelacion ? <div className="sub">{i.motivoCancelacion}</div> : null}
                      </td>
                      <td>
                        {i.cancelado ? (
                          <span className="sub">—</span>
                        ) : f.length ? (
                          <Chip nivel="warn">Falta: {textoCampos(f)}</Chip>
                        ) : (
                          <span className="sub">Completa</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <p className={css.columnaVacia}>Sin órdenes {etapa === "cancelado" ? "canceladas" : "ingresadas"} con estos filtros.</p>
          )}
        </div>
      ) : null}
    </section>
  );
}
