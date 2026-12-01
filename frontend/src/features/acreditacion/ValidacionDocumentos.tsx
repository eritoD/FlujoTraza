import { useState } from "react";
import { Boton } from "@/components/Boton";
import { mensajeDeError } from "@/components/EstadoCarga";
import { Chip } from "@/components/Chip";
import {
  DOCUMENTOS_MINIMOS, tiempoPerdido, type CasoAcreditacion, type EventoAcreditacion, type ResultadoMandante,
} from "@/domain/acreditacion";
import type { Nivel } from "@/domain/types";
import { Fecha } from "./CalendarioFolios";
import { CampoEvento, FormularioEvento, type EnviarEvento } from "./FormularioEvento";
import { resultadoMandante, resultadoPreocupacional } from "./modelo";
import css from "./acreditacion.module.css";

const NIVEL: Record<string, Nivel> = { aprobada: "ok", aprobado: "ok", rechazada: "crit", rechazado: "crit", pendiente: "neutral" };

/** Ejecuta un evento de un clic y deja el error visible junto al control. */
function useAccion(enviar: EnviarEvento) {
  const [error, setError] = useState<string>();
  const [enCurso, setEnCurso] = useState(false);
  async function ejecutar(evento: EventoAcreditacion) {
    setError(undefined);
    setEnCurso(true);
    try { await enviar(evento); } catch (e) { setError(mensajeDeError(e)); } finally { setEnCurso(false); }
  }
  return { ejecutar, error, enCurso };
}

interface Props { caso: CasoAcreditacion; editable: boolean; hoy: string; feriados: string[]; ocupado: boolean; enviar: EnviarEvento }

export function ValidacionDocumentos({ caso, editable, hoy, ocupado, enviar }: Omit<Props, "feriados">) {
  const { ejecutar, error, enCurso } = useAccion(enviar);
  const mandante = resultadoMandante(caso);
  const preo = resultadoPreocupacional(caso);
  const entregados = caso.documentosEntregados ?? [];
  const bloqueo = !editable || ocupado || enCurso || caso.estado === "confirmado";
  const opciones = (actual: string, valores: [string, string][], enviarValor: (v: string) => EventoAcreditacion, bloquear = bloqueo) => (
    <div className={css.segmento} role="group">
      {valores.map(([v, texto]) => (
        <Boton key={v} pequeno aria-pressed={actual === v} disabled={bloquear} onClick={() => void ejecutar(enviarValor(v))}>{texto}</Boton>
      ))}
    </div>
  );

  return (
    <>
      <div className={css.filaControl}>
        <div><strong>Validación del mandante</strong><span className="sub">¿Está en condición de ingresar?</span></div>
        <Chip nivel={NIVEL[mandante]}>{mandante === "aprobada" ? "Aprobada" : mandante === "rechazada" ? "Rechazada" : "Pendiente"}</Chip>
        {opciones(mandante, [["pendiente", "Pendiente"], ["aprobada", "Aprobada"], ["rechazada", "Rechazada"]],
          (v) => ({ tipo: "validar_mandante", id: caso.id, resultado: v as ResultadoMandante }))}
      </div>
      <div className={css.filaControl}>
        <div><strong>Examen preocupacional</strong><span className="sub">Se registra con la fecha de hoy</span></div>
        <Chip nivel={NIVEL[preo]}>{preo === "aprobado" ? "Aprobado" : preo === "rechazado" ? "Rechazado" : "Pendiente"}</Chip>
        {opciones(preo, [["pendiente", "Pendiente"], ["aprobado", "Aprobado"], ["rechazado", "Rechazado"]],
          (v) => ({ tipo: "preocupacional", id: caso.id, resultado: v as "aprobado", fecha: hoy }))}
      </div>
      <fieldset className={css.documentos} disabled={!editable || ocupado || enCurso}>
        <legend>Documentos mínimos para contratar · {entregados.length} de {DOCUMENTOS_MINIMOS.length}</legend>
        <ul>
          {DOCUMENTOS_MINIMOS.map((d) => (
            <li key={d.id}>
              <label>
                <input
                  type="checkbox" checked={entregados.includes(d.id)}
                  onChange={(e) => void ejecutar({ tipo: "documento", id: caso.id, documentoId: d.id, entregado: e.target.checked })}
                />
                <span>{d.nombre}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      {error && <p className={css.error} role="alert">{error}</p>}
    </>
  );
}

/** Las fechas con el mandante y lo que cuesta cada día de espera. */
export function FechasMandante({ caso, hoy, feriados, editable, ocupado, enviar }: Props) {
  const f = caso.fechasMandante ?? {};
  const perdido = tiempoPerdido(caso.listoEl, f.respuestaEl, hoy, feriados);
  const atrasada = !f.respuestaEl && !!f.respuestaEsperadaEl && f.respuestaEsperadaEl < hoy;
  return (
    <>
      <dl className={css.datos}>
        <div><dt>Lista para trabajar</dt><dd>{caso.listoEl ? <Fecha fecha={caso.listoEl} /> : "Aún no"}</dd></div>
        <div><dt>Enviado al mandante</dt><dd>{f.enviadoEl ? <Fecha fecha={f.enviadoEl} /> : "Sin enviar"}</dd></div>
        <div><dt>Respuesta esperada</dt><dd>{f.respuestaEsperadaEl ? <Fecha fecha={f.respuestaEsperadaEl} /> : "Sin fecha"}</dd></div>
        <div><dt>Respuesta recibida</dt><dd>{f.respuestaEl ? <Fecha fecha={f.respuestaEl} /> : "Pendiente"}</dd></div>
      </dl>
      {caso.listoEl && (
        <p className={perdido > 0 ? css.aviso : css.exito}>
          <strong>{perdido} {perdido === 1 ? "día hábil perdido" : "días hábiles perdidos"}</strong>
          {" "}desde que la persona quedó lista{f.respuestaEl ? " hasta la respuesta." : " hasta hoy, sin acreditación."}
        </p>
      )}
      {atrasada && <p className={css.error} role="alert">El mandante no respondió en la fecha esperada. Haz seguimiento.</p>}
      {editable && !f.respuestaEl && (
        <FormularioEvento
          key={f.respuestaEsperadaEl ?? "sin"} etiqueta="Fecha de respuesta esperada" boton="Guardar fecha de respuesta"
          ocupado={ocupado} enviar={enviar} exito="Fecha guardada."
          evento={(datos) => {
            const fecha = String(datos.get("respuestaEsperadaEl") ?? "");
            if (!fecha) throw new Error("Indica la fecha en que el mandante debe responder.");
            return { tipo: "fechas_mandante", id: caso.id, respuestaEsperadaEl: fecha };
          }}
        >
          <CampoEvento etiqueta="Respuesta esperada el">
            {(id) => <input id={id} name="respuestaEsperadaEl" type="date" min={hoy} defaultValue={f.respuestaEsperadaEl ?? ""} required />}
          </CampoEvento>
        </FormularioEvento>
      )}
    </>
  );
}
