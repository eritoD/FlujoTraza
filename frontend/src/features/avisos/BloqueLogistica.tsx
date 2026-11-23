import { Link, useLocation } from "react-router-dom";
import { EstadoCarga } from "@/components/EstadoCarga";
import { Panel } from "@/components/Panel";
import { Vacio } from "@/components/Vacio";
import { fmt } from "@/domain/fechas";
import type { GrupoId, ProyectoId } from "@/domain/types";
import { useActividadLogistica, useAvisos, useContexto, useResumenLogistica, useSolicitudes } from "@/services/queries";
import { ListaAvisos } from "./ListaAvisos";
import { useAvisosVistos } from "./useAvisosVistos";
import css from "./avisos.module.css";

export function BloqueLogistica(p: { proyectoId?: ProyectoId; grupoId?: GrupoId }) {
  const filtro = { proyectoId: p.proyectoId || undefined, grupoId: p.grupoId || undefined };
  const resumen = useResumenLogistica(filtro);
  const avisos = useAvisos(filtro);
  const actividad = useActividadLogistica({ ...filtro, limite: 5 });
  const solicitudes = useSolicitudes(filtro);
  const contexto = useContexto();
  const { marcarVistos } = useAvisosVistos();
  const { search } = useLocation();
  const parametros = new URLSearchParams(search);
  parametros.delete("tecnico");
  const consulta = parametros.toString();
  const consultas = [resumen, avisos, solicitudes, contexto];
  const error = consultas.find((q) => q.isError)?.error;
  return <Panel titulo="Solicitudes a Logística" bajada="Solicitudes, avisos vigentes y últimos movimientos del proyecto y grupo seleccionados." cuerpoClassName={css.bloque}>
    {error ? <EstadoCarga error={error} onReintentar={() => { consultas.forEach((q) => void q.refetch()); }} /> : !resumen.data || !avisos.data || !solicitudes.data || !contexto.data ? <EstadoCarga texto="Cargando solicitudes y avisos…" /> : <>
      <div className={css.indicadores}>
        {[
          { etiqueta: "Sin tomar", valor: resumen.data.sinTomar, alerta: false },
          { etiqueta: "Atrasadas", valor: resumen.data.atrasadas, alerta: true },
          { etiqueta: "Con falta de stock", valor: resumen.data.conFaltaStock, alerta: true },
          { etiqueta: "Abiertas", valor: resumen.data.abiertas, alerta: false },
        ].map((k) => <div key={k.etiqueta}><span>{k.etiqueta}</span><b className="num" data-alerta={k.alerta && k.valor ? "" : undefined}>{k.valor}</b></div>)}
      </div>
      <ListaAvisos avisos={avisos.data} solicitudes={solicitudes.data} contexto={contexto.data} onVer={(a) => marcarVistos([a.id])} />
    </>}
    <section className={css.actividad} aria-label="Últimos movimientos de Logística"><h3>Últimos movimientos</h3>
      {actividad.isError ? <EstadoCarga error={actividad.error} onReintentar={() => void actividad.refetch()} /> : !actividad.data ? <EstadoCarga texto="Cargando movimientos…" /> : !actividad.data.length ? <Vacio>No hay movimientos de bodega para los filtros actuales.</Vacio> : <ul>
        {actividad.data.slice(0, 5).map((e) => <li key={e.id}><div>{e.texto}</div><div className="sub"><time dateTime={e.fecha}>{fmt(e.fecha.slice(0, 10))}</time> · <Link className={css.enlace} to={`/jefatura/solicitudes/${encodeURIComponent(e.solicitudId)}${consulta ? `?${consulta}` : ""}`}><span className="mono">{solicitudes.data?.find((s) => s.id === e.solicitudId)?.folio ?? e.solicitudId}</span> · Ver solicitud</Link></div></li>)}
      </ul>}
    </section>
  </Panel>;
}
