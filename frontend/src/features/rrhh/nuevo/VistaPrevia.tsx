/**
 * Vista previa de la nueva orden: anticipación del pre-aviso, grupo de ingreso y los 15 plazos que se
 * generarán, agrupados por área. Marca los plazos que nacerían vencidos o por vencer.
 */
import { Chip } from "@/components/Chip";
import { META_ANTICIPACION_PREAVISO } from "@/domain/constantes";
import { diasHabiles, esHabil, fmt, fmtCorto, fmtRel } from "@/domain/fechas";
import { plazosDesdeDiaD } from "@/domain/rrhh";
import type { Contexto, Ingreso } from "@/domain/types";
import { diasHab, nombreProyecto } from "../comun/apoyo";
import { Franja } from "../comun/Franja";
import { anticipacionPrevista, diaDSugerido, faltantesFormulario, plazosPorArea, textoCampos, type FormularioOrden } from "../logica";
import css from "./nuevo.module.css";

const ES_FECHA = /^\d{4}-\d{2}-\d{2}$/;

interface Props {
  formulario: FormularioOrden;
  contexto: Contexto;
  ingresos: readonly Ingreso[];
  className?: string;
}

export function VistaPrevia({ formulario: f, contexto: ctx, ingresos, className }: Props) {
  const diaDValido = ES_FECHA.test(f.diaD) && esHabil(f.diaD, ctx.feriados) && f.diaD >= ctx.hoy;
  const antic = diaDValido ? anticipacionPrevista(f.preAviso, f.diaD, ctx.feriados) : null;
  const grupo = diaDValido ? ctx.grupos.find((g) => g.diaD === f.diaD) : undefined;
  const enGrupo = grupo ? ingresos.filter((i) => i.grupoId === grupo.id && !i.cancelado).length : 0;
  const pendientes = faltantesFormulario(f);
  const areas = diaDValido ? plazosPorArea(plazosDesdeDiaD(f.diaD, ctx.feriados)) : [];

  return (
    <aside className={`panel ${css.vistaPrevia} ${className ?? ""}`} aria-labelledby="vp-titulo">
      <div className="panel-h">
        <div>
          <h2 id="vp-titulo">Vista previa del pre-aviso</h2>
          <p>Lo que recibirán las áreas al levantar la orden.</p>
        </div>
      </div>
      <div className={css.vpCuerpo}>
        <div className={css.vpPersona}>
          <b>{f.nombre.trim() || "Nombre por completar"}</b>
          <span className="sub">
            {[f.cargo || "Cargo por definir", f.proyectoId ? nombreProyecto(ctx, f.proyectoId) : "Proyecto por definir"].join(" · ")}
          </span>
        </div>

        <dl className={css.vpDatos}>
          <div>
            <dt>Día D</dt>
            <dd>{diaDValido ? fmtCorto(f.diaD) : "—"}</dd>
          </div>
          <div>
            <dt>Anticipación</dt>
            <dd>
              {antic == null ? (
                "—"
              ) : (
                <Chip nivel={antic >= META_ANTICIPACION_PREAVISO ? "ok" : antic >= 2 ? "warn" : "crit"}>{diasHab(antic)}</Chip>
              )}
            </dd>
          </div>
          <div>
            <dt>Grupo</dt>
            <dd>{!diaDValido ? "—" : grupo ? `${grupo.nombre} (${enGrupo} ${enGrupo === 1 ? "persona" : "personas"})` : `Nuevo: Ingreso ${fmt(f.diaD)}`}</dd>
          </div>
        </dl>

        {antic != null && antic < META_ANTICIPACION_PREAVISO ? (
          <Franja nivel="warn">
            <b>Pre-aviso con poca anticipación.</b> Las áreas tendrán {diasHab(antic)} para preparar el ingreso; la meta es 3.
            Si es posible, mueve el Día D al {fmtCorto(diaDSugerido(f.preAviso, ctx.feriados))} o después.
          </Franja>
        ) : null}

        {pendientes.length ? (
          <Franja nivel="info">
            Quedará pendiente: {textoCampos(pendientes)}. Puedes completarlo después en la ficha.
          </Franja>
        ) : null}

        <div>
          <h3 className={css.vpSubtitulo}>Plazos por área</h3>
          {!diaDValido ? (
            <p className={css.vpVacio}>Indica un Día D hábil para ver los 15 plazos que se generarán.</p>
          ) : (
            <ul className={css.vpAreas}>
              {areas.map((a) => (
                <li key={a.areaId}>
                  <span className={css.vpArea}>{a.nombre}</span>
                  <ul>
                    {a.plazos.map((p) => {
                      const d = diasHabiles(ctx.hoy, p.plazo, ctx.feriados);
                      return (
                        <li key={p.tareaDefId} data-riesgo={d < 0 ? "crit" : d <= 1 ? "warn" : undefined}>
                          <span>{p.nombre}</span>
                          <span className={css.vpPlazo}>
                            <span className="num">{fmtCorto(p.plazo)}</span> <span className="mono sub">{fmtRel(p.offset)}</span>
                          </span>
                          {d < 0 ? <span className={css.vpMarca}>Nace vencida</span> : d <= 1 ? <span className={css.vpMarca}>Vence {d === 0 ? "hoy" : "mañana"}</span> : null}
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </aside>
  );
}
