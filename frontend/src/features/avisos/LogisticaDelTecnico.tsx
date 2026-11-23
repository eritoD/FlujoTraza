import { Link, useLocation } from "react-router-dom";
import { EstadoCarga } from "@/components/EstadoCarga";
import { EstadoSolicitud } from "@/components/logistica/EstadoSolicitud";
import { TAREA_POR_ID } from "@/domain/constantes";
import { fmt } from "@/domain/fechas";
import type { Ingreso, TipoSolicitud } from "@/domain/types";
import { useContexto, useSolicitudes } from "@/services/queries";
import css from "./avisos.module.css";

const TIPOS: { tipo: TipoSolicitud; nombre: string }[] = [
  { tipo: "epp", nombre: "EPP" }, { tipo: "suite", nombre: "Suite" }, { tipo: "herramientas", nombre: "Herramientas" },
];
const ESTADOS_LINEA = { pendiente: "Pendiente", lista: "Lista para entrega", entregada: "Entregada", anulada: "Anulada" };

export function LogisticaDelTecnico(p: { ingreso: Ingreso }) {
  const solicitudes = useSolicitudes({ ingresoId: p.ingreso.id });
  const contexto = useContexto();
  const { search } = useLocation();
  const parametros = new URLSearchParams(search);
  parametros.delete("tecnico");
  const consulta = parametros.toString();
  const error = solicitudes.error ?? contexto.error;
  return <section aria-label={`Logística de ${p.ingreso.tecnico.nombre}`}><h4>Logística</h4>
    {error ? <EstadoCarga error={error} onReintentar={() => { void solicitudes.refetch(); void contexto.refetch(); }} /> : !solicitudes.data || !contexto.data ? <EstadoCarga texto="Cargando Logística del técnico…" /> : <ul className={css.lineas}>
      {TIPOS.map(({ tipo, nombre }) => {
        const solicitud = solicitudes.data.find((s) => s.tipo === tipo && s.lineas.some((l) => l.ingresoId === p.ingreso.id));
        const linea = solicitud?.lineas.find((l) => l.ingresoId === p.ingreso.id);
        const faltantes = linea?.items.filter((i) => i.estado === "faltante") ?? [];
        return <li key={tipo}>
          <div className={css.filaAviso}><strong>{nombre}</strong>{solicitud ? <EstadoSolicitud estado={solicitud.estado} /> : null}</div>
          {solicitud && linea ? <>
            <div className="sub">{ESTADOS_LINEA[linea.estado]}{linea.entregadaEl ? ` el ${fmt(linea.entregadaEl)}` : ""} · {solicitud.responsableId ? `Tomada por ${contexto.data.personas.find((persona) => persona.id === solicitud.responsableId)?.nombre ?? solicitud.responsableId}` : "Sin tomar"}</div>
            {linea.estado !== "anulada" && linea.estado !== "entregada" && linea.bloqueadaPor.length ? <div className="sub">Espera: {linea.bloqueadaPor.map((t) => TAREA_POR_ID[t].nombre).join(", ")}</div> : null}
            {faltantes.length ? <ul className={css.faltantes}>{faltantes.map((i) => <li key={i.id}><span className="crit-t">Falta stock: {contexto.data.catalogo.find((c) => c.id === i.itemId)?.nombre ?? i.itemId} · talla {i.talla ?? "única"} · {i.cantidad}</span>{i.nota ? <div className="sub">{i.nota}</div> : null}</li>)}</ul> : <div className="sub">Sin faltantes declarados para este técnico.</div>}
            <Link className={css.enlace} to={`/jefatura/solicitudes/${encodeURIComponent(solicitud.id)}${consulta ? `?${consulta}` : ""}`} aria-label={`Ver solicitud ${solicitud.folio} de ${nombre}`}><span className="mono">{solicitud.folio}</span> · Ver solicitud</Link>
          </> : <p className="sub">{p.ingreso.cancelado ? "Ingreso cancelado. No requiere entrega." : "No hay una solicitud asociada a esta entrega."}</p>}
        </li>;
      })}
    </ul>}
  </section>;
}
