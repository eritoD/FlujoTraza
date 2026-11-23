/**
 * /rrhh/cumplimiento — Cumplimiento de RRHH (paquete R): KPI de anticipación del pre-aviso, firma de
 * contratos a tiempo y fichas incompletas (metricasRrhh), gráfico por grupo y tabla por grupo.
 * Filtros de proyecto y grupo en la URL (los mismos del pipeline).
 */
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Chip } from "@/components/Chip";
import { EstadoCarga } from "@/components/EstadoCarga";
import { Panel } from "@/components/Panel";
import { Vacio } from "@/components/Vacio";
import { CAMPOS_FICHA, ETAPAS_RRHH, META_ANTICIPACION_PREAVISO, META_CUMPLIMIENTO } from "@/domain/constantes";
import { fmt, fmtDecimal, fmtLargo } from "@/domain/fechas";
import { nivel } from "@/domain/metricas";
import { metricasRrhh } from "@/domain/rrhh";
import { useContexto, useIngresos } from "@/services/queries";
import { FiltrosRrhh } from "./comun/FiltrosRrhh";
import { useFiltrosRrhh } from "./comun/useFiltrosRrhh";
import { nombreGrupo } from "./comun/apoyo";
import comun from "./comun/comun.module.css";
import { GraficoAnticipacion } from "./cumplimiento/GraficoAnticipacion";
import css from "./cumplimiento/cumplimiento.module.css";
import { filtrarOrdenes } from "./logica";

const pctTexto = (p: number | null) => (p == null ? "—" : `${p} %`);

export default function CumplimientoRrhhPage() {
  const contexto = useContexto();
  const ingresos = useIngresos();
  const { filtros } = useFiltrosRrhh();
  const ctx = contexto.data;
  const filtrados = useMemo(
    () => filtrarOrdenes(ingresos.data ?? [], { proyectoId: filtros.proyectoId, grupoId: filtros.grupoId, q: "" }),
    [ingresos.data, filtros.proyectoId, filtros.grupoId],
  );
  const m = useMemo(() => (ctx ? metricasRrhh(filtrados, ctx.hoy, ctx.feriados) : null), [filtrados, ctx]);

  if (!ctx || !ingresos.data || !m) {
    return (
      <EstadoCarga
        error={contexto.error ?? ingresos.error}
        onReintentar={() => {
          void contexto.refetch();
          void ingresos.refetch();
        }}
      />
    );
  }

  const enlaceGrupo = (grupoId: string) => {
    const p = new URLSearchParams();
    if (filtros.proyectoId) p.set("proyecto", filtros.proyectoId);
    p.set("grupo", grupoId);
    return `/rrhh/pipeline?${p}`;
  };
  const camposConFalta = CAMPOS_FICHA.filter((c) => m.datosFaltantes.porCampo[c.id] > 0);
  const maxEtapa = Math.max(1, ...ETAPAS_RRHH.map((e) => m.porEtapa[e.id]));

  return (
    <section className={`view ${comun.vista}`}>
      <div className={comun.cabecera}>
        <div>
          <h1>Cumplimiento de RRHH</h1>
          <p>
            Corte: {fmtLargo(ctx.hoy)} · {m.ordenes} órdenes vigentes. Mide si RRHH avisa con tiempo a las áreas (meta: pre-aviso
            con {META_ANTICIPACION_PREAVISO} o más días hábiles), si firma los contratos dentro del plazo (D−3) y si las fichas llegan completas.
          </p>
        </div>
      </div>

      <FiltrosRrhh contexto={ctx} conBusqueda={false} />

      {m.ordenes === 0 ? (
        <Vacio>No hay órdenes vigentes con estos filtros.</Vacio>
      ) : (
        <>
          <div className="kpis">
            <div className="kpi" data-variante="rosa">
              <span className="k-l">Pre-aviso con anticipación</span>
              <span className="k-v">{pctTexto(m.anticipacion.pct)}</span>
              <span className="k-s">
                {m.anticipacion.cumplen} de {m.anticipacion.total} órdenes con {META_ANTICIPACION_PREAVISO} o más días hábiles
              </span>
            </div>
            <div className="kpi" data-variante="cian">
              <span className="k-l">Contratos firmados a tiempo</span>
              <span className="k-v">{pctTexto(m.contratos.pct)}</span>
              <span className="k-s">
                {m.contratos.aTiempo} de {m.contratos.exigibles} con plazo cumplido · meta {META_CUMPLIMIENTO} %
              </span>
            </div>
            <div className="kpi">
              <span className="k-l">Anticipación promedio</span>
              <span className="k-v">{m.anticipacion.promedio == null ? "—" : fmtDecimal(m.anticipacion.promedio)}</span>
              <span className="k-s">días hábiles entre pre-aviso y Día D</span>
            </div>
            <div className={m.contratos.vencidos ? "kpi alert" : "kpi"}>
              <span className="k-l">Contratos vencidos</span>
              <span className="k-v">{m.contratos.vencidos}</span>
              <span className="k-s">
                {m.contratos.vencidos ? "sin firmar con el plazo superado" : `${m.contratos.tarde} firmados con atraso`}
              </span>
            </div>
            <div className={m.datosFaltantes.ordenes ? "kpi alert" : "kpi"}>
              <span className="k-l">Fichas incompletas</span>
              <span className="k-v">{m.datosFaltantes.ordenes}</span>
              <span className="k-s">{m.datosFaltantes.ordenes ? "órdenes con datos por completar" : "todas las fichas completas"}</span>
            </div>
          </div>

          <div className="grid g-3-2">
            <Panel
              titulo="Anticipación del pre-aviso por grupo"
              bajada="Promedio de días hábiles entre el pre-aviso y el Día D. El punto marca la orden con menos anticipación del grupo."
            >
              <GraficoAnticipacion filas={m.porGrupo} />
              <ul className="leyenda-series" aria-hidden="true">
                <li>
                  <span className={`${css.muestra} ${css.muestraOk}`} /> Promedio en meta
                </li>
                <li>
                  <span className={`${css.muestra} ${css.muestraBajo}`} /> Promedio bajo la meta
                </li>
                <li>
                  <span className={css.muestraMin} /> Mínima del grupo
                </li>
              </ul>
            </Panel>

            <div className={css.columna}>
              <Panel titulo="Órdenes por etapa" bajada="Todas las órdenes con los filtros, incluidas las canceladas.">
                <ul className={css.etapas}>
                  {ETAPAS_RRHH.map((e) => (
                    <li key={e.id}>
                      <span>{e.nombre}</span>
                      <span className="track" aria-hidden="true">
                        <span className={css.relleno} style={{ width: `${(m.porEtapa[e.id] / maxEtapa) * 100}%` }} data-etapa={e.id} />
                      </span>
                      <b className="num">{m.porEtapa[e.id]}</b>
                    </li>
                  ))}
                </ul>
              </Panel>
              <Panel titulo="Datos faltantes en fichas" bajada="Logística los necesita para el EPP y TI para la cuenta y el celular.">
                {camposConFalta.length ? (
                  <ul className={css.faltantes}>
                    {camposConFalta.map((c) => (
                      <li key={c.id}>
                        <span>{c.nombre}</span>
                        <Chip nivel="warn">
                          {m.datosFaltantes.porCampo[c.id]} {m.datosFaltantes.porCampo[c.id] === 1 ? "ficha" : "fichas"}
                        </Chip>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={css.todoBien}>Todas las fichas vigentes están completas.</p>
                )}
                {m.datosFaltantes.ordenes ? (
                  <Link className={css.verAlertas} to="/rrhh/pipeline">
                    Ver fichas incompletas en Órdenes de ingreso
                  </Link>
                ) : null}
              </Panel>
            </div>
          </div>

          <Panel titulo="Detalle por grupo de ingreso" bajada="Órdenes vigentes por Día D. Contratos exigibles: los que ya cumplieron su plazo (D−3)." conCuerpo={false}>
            <div className={`tbl-wrap ${css.tablaWrap}`}>
              <table className={css.tabla}>
                <thead>
                  <tr>
                    <th>Grupo</th>
                    <th className="r">Órdenes</th>
                    <th className="r">Anticipación promedio</th>
                    <th className="r">Mínima</th>
                    <th className="r">Bajo la meta</th>
                    <th>Contratos a tiempo</th>
                    <th className="r">Fichas incompletas</th>
                  </tr>
                </thead>
                <tbody>
                  {m.porGrupo.map((g) => (
                    <tr key={g.grupoId}>
                      <td>
                        <Link to={enlaceGrupo(g.grupoId)} className="strong">
                          {nombreGrupo(ctx, g.grupoId)}
                        </Link>
                        <div className="sub">Día D {fmt(g.diaD)}</div>
                      </td>
                      <td className="r num">{g.ordenes}</td>
                      <td className={`r num ${g.anticipacionPromedio < META_ANTICIPACION_PREAVISO ? "warn-t" : ""}`}>
                        {fmtDecimal(g.anticipacionPromedio)} d
                      </td>
                      <td className={`r num ${g.anticipacionMinima < META_ANTICIPACION_PREAVISO ? "warn-t" : ""}`}>{g.anticipacionMinima} d</td>
                      <td className="r num">{g.bajoMeta ? <span className="warn-t">{g.bajoMeta}</span> : <span className="sub">0</span>}</td>
                      <td>
                        {g.contratosExigibles ? (
                          <span className={css.contratos}>
                            <Chip nivel={nivel(g.pctContratos)}>{pctTexto(g.pctContratos)}</Chip>
                            <span className="sub num">
                              {g.contratosATiempo} de {g.contratosExigibles}
                            </span>
                          </span>
                        ) : (
                          <span className="sub">Aún no exigibles</span>
                        )}
                      </td>
                      <td className="r num">{g.conDatosFaltantes ? <span className="warn-t">{g.conDatosFaltantes}</span> : <span className="sub">0</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </section>
  );
}
