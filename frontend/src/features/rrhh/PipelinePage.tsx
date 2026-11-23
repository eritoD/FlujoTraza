/**
 * /rrhh/pipeline — Órdenes de ingreso por etapa (paquete R).
 * Contadores por etapa (filtran), alertas que requieren acción de RRHH y tablero con las etapas previas al
 * Día D; las órdenes ingresadas y canceladas quedan en una lista compacta plegable.
 * Parámetros de la URL: proyecto, grupo, q, etapa.
 */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { EstadoCarga } from "@/components/EstadoCarga";
import { ETAPAS_RRHH } from "@/domain/constantes";
import { fmtLargo } from "@/domain/fechas";
import { etapaRrhh } from "@/domain/rrhh";
import type { EtapaRrhh } from "@/domain/types";
import { useContexto, useIngresos } from "@/services/queries";
import { FiltrosRrhh } from "./comun/FiltrosRrhh";
import { useFiltrosRrhh } from "./comun/useFiltrosRrhh";
import comun from "./comun/comun.module.css";
import { agruparPorEtapa, alertasRrhh, ETAPAS_ACTIVAS, filtrarOrdenes } from "./logica";
import { AlertasPipeline } from "./pipeline/AlertasPipeline";
import { ColumnaEtapa } from "./pipeline/ColumnaEtapa";
import { ListaCerradas } from "./pipeline/ListaCerradas";
import css from "./pipeline/pipeline.module.css";

export default function PipelinePage() {
  const contexto = useContexto();
  const ingresos = useIngresos();
  const { filtros, setFiltro, hay, limpiar } = useFiltrosRrhh();
  const [verCerradas, setVerCerradas] = useState<Partial<Record<EtapaRrhh, boolean>>>({});
  const ctx = contexto.data;

  const filtrados = useMemo(
    () => filtrarOrdenes(ingresos.data ?? [], filtros),
    [ingresos.data, filtros.proyectoId, filtros.grupoId, filtros.q],
  );
  const porEtapa = useMemo(() => agruparPorEtapa(filtrados), [filtrados]);
  const alertas = useMemo(() => alertasRrhh(filtrados, ctx?.feriados), [filtrados, ctx]);

  if (!ctx || !ingresos.data) {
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

  const etapa = filtros.etapa;
  const columnas: EtapaRrhh[] = etapa ? (ETAPAS_ACTIVAS.includes(etapa) ? [etapa] : []) : ETAPAS_ACTIVAS;
  const cerradas = etapa ? (ETAPAS_ACTIVAS.includes(etapa) ? [] : [etapa]) : (["ingresado", "cancelado"] as EtapaRrhh[]);
  const enCurso = ETAPAS_ACTIVAS.reduce((s, e) => s + porEtapa[e].length, 0);

  return (
    <section className={`view ${comun.vista}`}>
      <div className={comun.cabecera}>
        <div>
          <h1>Órdenes de ingreso</h1>
          <p>
            Corte: {fmtLargo(ctx.hoy)} · <b>{enCurso}</b> {enCurso === 1 ? "orden" : "órdenes"} antes del Día D. Al levantar
            una orden sale el pre-aviso a todas las áreas; la meta es avisar con 3 o más días hábiles.
          </p>
        </div>
        <div className={comun.cabeceraAcciones}>
          <Link className="btn primario" to="/rrhh/nuevo">
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            Nueva orden
          </Link>
        </div>
      </div>

      <FiltrosRrhh contexto={ctx} />

      <nav className={css.etapas} aria-label="Etapas de la orden de ingreso">
        <ol>
          {ETAPAS_RRHH.map((e, k) => {
            const n = porEtapa[e.id].length;
            const activa = etapa === e.id;
            return (
              <li key={e.id}>
                <button
                  type="button"
                  className={css.etapa}
                  data-etapa={e.id}
                  aria-pressed={activa}
                  onClick={() => setFiltro("etapa", activa ? "" : e.id)}
                  title={activa ? "Quitar filtro de etapa" : `Ver solo: ${e.nombre}`}
                >
                  <span className={css.etapaPaso} aria-hidden="true">
                    {k + 1}
                  </span>
                  <span className={css.etapaTexto}>
                    <span className={css.etapaNombre}>{e.nombre}</span>
                    <span className={css.etapaDesc}>{e.descripcion}</span>
                  </span>
                  <span className={css.etapaN}>
                    {n}
                    <span className={comun.oculto}>{n === 1 ? " orden" : " órdenes"}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <AlertasPipeline alertas={alertas} contexto={ctx} />

      <div className={css.resultado} aria-live="polite">
        {hay
          ? `${filtrados.filter((i) => !etapa || etapaRrhh(i) === etapa).length} de ${ingresos.data.length} órdenes con los filtros aplicados.`
          : `${ingresos.data.length} órdenes en total.`}
        {hay ? (
          <>
            {" "}
            <button type="button" className="btn link" onClick={limpiar}>
              Quitar filtros
            </button>
          </>
        ) : null}
      </div>

      {columnas.length ? (
        <div className={css.tablero} data-solo={columnas.length === 1 ? "" : undefined}>
          {columnas.map((e) => (
            <ColumnaEtapa key={e} etapa={e} ingresos={porEtapa[e]} contexto={ctx} solo={columnas.length === 1} />
          ))}
        </div>
      ) : null}

      {cerradas.map((e) => (
        <ListaCerradas
          key={e}
          etapa={e}
          ingresos={porEtapa[e]}
          contexto={ctx}
          abierta={Boolean(etapa) || Boolean(filtros.q.trim()) || Boolean(verCerradas[e])}
          onAlternar={etapa || filtros.q.trim() ? undefined : () => setVerCerradas((v) => ({ ...v, [e]: !v[e] }))}
        />
      ))}
    </section>
  );
}
