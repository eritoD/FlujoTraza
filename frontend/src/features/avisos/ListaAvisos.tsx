import { Link, useLocation } from "react-router-dom";
import { Chip } from "@/components/Chip";
import { Vacio } from "@/components/Vacio";
import { EstadoSolicitud } from "@/components/logistica/EstadoSolicitud";
import { PlazoSolicitud } from "@/components/logistica/PlazoSolicitud";
import type { Aviso, Contexto, Solicitud } from "@/domain/types";
import css from "./avisos.module.css";

export function ListaAvisos({ avisos, solicitudes = [], contexto, compacta = false, vistos, onVer }: {
  avisos: Aviso[];
  solicitudes?: Solicitud[];
  contexto?: Contexto;
  compacta?: boolean;
  vistos?: ReadonlySet<string>;
  onVer?: (aviso: Aviso) => void;
}) {
  const { search } = useLocation();
  const parametros = new URLSearchParams(search);
  parametros.delete("tecnico");
  const consulta = parametros.toString();
  const porId = new Map(solicitudes.map((s) => [s.id, s]));
  const enlace = (aviso: Aviso) => `/jefatura/solicitudes/${encodeURIComponent(aviso.solicitudId)}${consulta ? `?${consulta}` : ""}`;
  if (!avisos.length) return <Vacio>No hay avisos de Logística para los filtros actuales.</Vacio>;
  if (compacta) return <ul className={css.listaAvisos}>{avisos.map((a) => <li key={a.id}>
    <div className={css.filaAviso}><Chip nivel={a.nivel}>{a.nivel === "crit" ? "Crítico" : "Atención"}</Chip>{vistos?.has(a.id) ? <span className="sub">Visto</span> : <span className={css.nuevo}>Nuevo</span>}</div>
    <Link className={css.enlace} to={enlace(a)} onClick={() => onVer?.(a)}>{a.titulo}</Link>
    <div className="sub">{a.folio} · {a.detalle}</div>
  </li>)}</ul>;

  return <div className={css.tablaContenedor}><table className={css.tablaAvisos}>
    <caption className={css.soloLectores}>Avisos vigentes de Logística</caption>
    <thead><tr><th scope="col">Aviso</th><th scope="col">Solicitud</th><th scope="col">Proyecto y grupo</th><th scope="col">Plazo</th><th scope="col">Etapa</th><th scope="col"><span className={css.soloLectores}>Acción</span></th></tr></thead>
    <tbody>{avisos.map((a) => {
      const solicitud = porId.get(a.solicitudId);
      return <tr key={a.id}>
        <td data-etiqueta="Aviso"><div className={css.filaAviso}><Chip nivel={a.nivel}>{a.nivel === "crit" ? "Crítico" : "Atención"}</Chip></div><div className="strong">{a.titulo}</div></td>
        <td data-etiqueta="Solicitud" className="mono">{a.folio}</td>
        <td data-etiqueta="Proyecto y grupo"><div>{contexto?.proyectos.find((p) => p.id === a.proyectoId)?.nombre ?? a.proyectoId}</div><div className="sub">{contexto?.grupos.find((g) => g.id === a.grupoId)?.nombre ?? a.grupoId}</div></td>
        <td data-etiqueta="Plazo">{solicitud ? <PlazoSolicitud plazo={solicitud.plazo} /> : <span className="sub">Plazo no disponible</span>}</td>
        <td data-etiqueta="Etapa">{solicitud ? <EstadoSolicitud estado={solicitud.estado} /> : "Etapa no disponible"}</td>
        <td><Link className={css.enlace} to={enlace(a)} onClick={() => onVer?.(a)} aria-label={`Ver solicitud ${a.folio}: ${a.titulo}`}>Ver solicitud</Link></td>
      </tr>;
    })}</tbody>
  </table></div>;
}
