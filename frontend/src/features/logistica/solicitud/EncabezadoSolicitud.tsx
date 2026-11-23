import { MarcaFaltaStock } from "@/components/logistica/MarcaFaltaStock";
import { PasosSolicitud } from "@/components/logistica/PasosSolicitud";
import { PlazoSolicitud } from "@/components/logistica/PlazoSolicitud";
import { fmt, fmtCorto } from "@/domain/fechas";
import type { Contexto, PersonaId, SolicitudDetalle } from "@/domain/types";
import { fechasEtapas, lineasActivas, nombreGrupo, nombrePersona, nombreProyecto, resumenQueSePide, tituloSolicitud } from "./apoyo";
import css from "./solicitud.module.css";

interface Props {
  d: SolicitudDetalle;
  contexto: Contexto | undefined;
  personaId: PersonaId;
  modo: "gestion" | "lectura";
}

/** Título, folio, franja de datos (plazo, quién la pide, grupo y Día D, tomada por) y las cinco etapas. */
export function EncabezadoSolicitud({ d, contexto, personaId, modo }: Props) {
  const unitaria = lineasActivas(d).length <= 1;
  const responsable = d.responsableId ? nombrePersona(contexto, d.responsableId) : null;
  const esMia = modo === "gestion" && d.responsableId === personaId;

  return (
    <div className="panel">
      <div className={css.encabezado}>
        <div className={css.titulo}>
          <h1>{tituloSolicitud(d)}</h1>
          <span className="mono">{d.folio}</span>
          <span className={css.modalidad}>{unitaria ? "Unitaria" : "Grupal"}</span>
          {d.faltaStock ? <MarcaFaltaStock /> : null}
        </div>
        <p className="sub">{resumenQueSePide(d)}</p>

        <div className={css.datos}>
          <div>
            <span className={css.etq}>Plazo</span>
            <PlazoSolicitud plazo={d.plazo} grande />
          </div>
          <div>
            <span className={css.etq}>Quién la pide</span>
            <b>{nombrePersona(contexto, d.solicitanteId)}</b>
            <small>{nombreProyecto(contexto, d.proyectoId)}</small>
          </div>
          <div>
            <span className={css.etq}>Grupo y Día D</span>
            <b>{nombreGrupo(contexto, d.grupoId)}</b>
            <small>Día D {fmtCorto(d.diaD)}</small>
          </div>
          <div>
            <span className={css.etq}>Tomada por</span>
            {responsable ? (
              <>
                <b>{esMia ? `${responsable} (usted)` : responsable}</b>
                <small>desde el {fmt(d.tomadaEl)}</small>
              </>
            ) : (
              <>
                <b className={css.sinTomar}>Sin tomar</b>
                <small>en bandeja desde el {fmt(d.creadaEl)}</small>
              </>
            )}
          </div>
        </div>

        {d.estado === "anulada" ? (
          <p className={css.anulada}>Solicitud anulada: todos sus técnicos cancelaron el ingreso.</p>
        ) : (
          <PasosSolicitud estado={d.estado} fechas={fechasEtapas(d)} />
        )}
      </div>
    </div>
  );
}
