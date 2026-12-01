import { Link } from "react-router-dom";
import { Boton } from "@/components/Boton";
import { EstadoSolicitud } from "@/components/logistica/EstadoSolicitud";
import { PlazoSolicitud } from "@/components/logistica/PlazoSolicitud";
import { TIPO_SOLICITUD } from "@/domain/constantes";
import { textoFrente } from "@/domain/frentes";
import type { Contexto, PersonaId, Solicitud } from "@/domain/types";
import { lineasActivas, nombreGrupo, nombrePersona, nombreProyecto, plural, resumenQueSePide } from "../solicitud/apoyo";
import { sePuedeTomar } from "./vistas";
import css from "./bandeja.module.css";

interface Props {
  s: Solicitud;
  contexto: Contexto | undefined;
  personaId: PersonaId;
  onAbrir: () => void;
  onTomar: () => void;
  tomando: boolean;
}

/** Una fila de la bandeja: plazo, qué se pide, quién la pide, etapa y acción. */
export function FilaSolicitud({ s, contexto, personaId, onAbrir, onTomar, tomando }: Props) {
  const activas = lineasActivas(s);
  const unitaria = activas.length <= 1;
  const tecnicos = activas.map((l) => l.tecnico.nombre);
  const c = s.contadores;
  const puedeTomar = sePuedeTomar(s);
  const responsable = s.responsableId ? nombrePersona(contexto, s.responsableId) : null;
  const esMia = s.responsableId === personaId;
  const titulo = `${s.folio}, ${TIPO_SOLICITUD[s.tipo].nombre}, ${s.plazo.texto}`;

  return (
    <tr
      className={`click ${css.fila}`}
      tabIndex={0}
      aria-label={`Abrir ${titulo}`}
      onClick={onAbrir}
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target === e.currentTarget) onAbrir();
      }}
    >
      <td className={css.cPlazo}>
        <PlazoSolicitud plazo={s.plazo} grande />
      </td>
      <td data-etiqueta="Qué se pide">
        <div className={css.linea1}>
          <b>{TIPO_SOLICITUD[s.tipo].nombre}</b>
          <span className={css.modalidad}>{unitaria ? "Unitaria" : "Grupal"}</span>
        </div>
        <div className="sub">
          {resumenQueSePide(s)} · <span className="mono">{s.folio}</span>
        </div>
      </td>
      <td data-etiqueta="Quién la pide">
        <div className={css.linea1}>{nombreProyecto(contexto, s.proyectoId)}</div>
        <div className="sub">
          {nombrePersona(contexto, s.solicitanteId)} · {nombreGrupo(contexto, s.grupoId)}
        </div>
        <div className="sub" title={tecnicos.join(", ")}>
          {unitaria ? tecnicos[0] ?? "" : resumenTecnicos(tecnicos)}
        </div>
      </td>
      <td data-etiqueta="Etapa">
        <EstadoSolicitud estado={s.estado} />
        {c.lineas > 1 || c.lineasEntregadas > 0 ? (
          <div className="sub">
            {c.lineasEntregadas} de {c.lineas} {plural(c.lineas, "entregada", "entregadas")}
          </div>
        ) : null}
        <div className={responsable ? "sub" : `sub ${css.sinTomar}`}>
          {responsable ? `Tomada por ${esMia ? "usted" : responsable}` : "Sin tomar"}
        </div>
        {unitaria ? activas[0] && <div className="sub">{textoFrente(activas[0])}</div> : (
          <details className="sub" onClick={(e) => e.stopPropagation()}>
            <summary>Avance por técnico</summary>
            <ul>{activas.map((l) => <li key={l.id}>
              <Link to={`/logistica/solicitudes/${encodeURIComponent(s.id)}?tecnico=${encodeURIComponent(l.ingresoId)}`}>{l.tecnico.nombre}</Link>
              {" · "}{textoFrente(l)}
            </li>)}</ul>
          </details>
        )}
      </td>
      <td className={css.cAccion}>
        {puedeTomar ? (
          <Boton
            variante="primario"
            pequeno
            disabled={tomando}
            onClick={(e) => {
              e.stopPropagation();
              onTomar();
            }}
            onKeyDown={(e) => e.stopPropagation()}
          >
            {tomando ? "Tomando…" : "Tomar"}
          </Boton>
        ) : (
          <Link
            to={`/logistica/solicitudes/${encodeURIComponent(s.id)}`}
            className={`btn sm ${css.abrir}`}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            Abrir
          </Link>
        )}
      </td>
    </tr>
  );
}

function resumenTecnicos(nombres: string[]): string {
  if (nombres.length <= 2) return nombres.join(" y ");
  return `${nombres.slice(0, 2).join(", ")} y ${nombres.length - 2} más`;
}
