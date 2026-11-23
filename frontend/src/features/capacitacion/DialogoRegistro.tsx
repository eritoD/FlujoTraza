/**
 * Diálogo para registrar el resultado de un técnico en una sesión: aprobado, reprobado, ausente,
 * asistió (sin resultado) o volver a "inscrito". Nota (1,0–7,0) en aprobado/reprobado; motivo obligatorio
 * en ausente y reprobado. Los errores del servidor (p. ej. CAEM práctico sin EPP) se explican dentro.
 */
import { useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import { Boton } from "@/components/Boton";
import { ETIQUETA_ESTADO_ASISTENCIA } from "@/domain/constantes";
import { fmtDecimal } from "@/domain/fechas";
import type { SesionCurso } from "@/domain/types";
import { useRegistrarAsistencia } from "@/services/queries";
import { AYUDA_ESTADO, ESTADOS_REGISTRO, leerNota, validarRegistro, type DatosRegistro, type ErroresForm, type FilaAsistencia } from "./apoyo";
import { AvisoError, Dialogo, useAccion } from "./comun";
import css from "./sesion.module.css";

interface Props {
  fila: FilaAsistencia | null;
  sesion: SesionCurso;
  onCerrar: () => void;
}

export function DialogoRegistro({ fila, sesion, onCerrar }: Props) {
  const registrar = useRegistrarAsistencia();
  const { ejecutar, error, limpiar, ocupado } = useAccion();
  const [datos, setDatos] = useState<DatosRegistro>({ estado: "aprobado", nota: "", motivo: "" });
  const [errores, setErrores] = useState<ErroresForm>({});
  const id = useId();

  useEffect(() => {
    if (!fila) return;
    const a = fila.asistencia;
    const estado = a.estado === "reprogramado" || a.estado === "inscrito" ? "aprobado" : a.estado;
    setDatos({ estado, nota: a.nota != null ? fmtDecimal(a.nota) : "", motivo: a.motivo ?? "" });
    setErrores({});
    limpiar();
  }, [fila, limpiar]);

  const conNota = datos.estado === "aprobado" || datos.estado === "reprobado";
  const conMotivo = datos.estado !== "aprobado" && datos.estado !== "inscrito";
  const motivoObligatorio = datos.estado === "ausente" || datos.estado === "reprobado";
  const solicitudEpp = fila?.bloqueadaPor.includes("epp") ? fila.ingreso?.tareas.epp.solicitudId : undefined;

  const enviar = async () => {
    if (!fila) return;
    const e = validarRegistro(datos);
    setErrores(e);
    if (Object.keys(e).length) {
      document.getElementById(`${id}-${Object.keys(e)[0]}`)?.focus();
      return;
    }
    const nota = conNota ? leerNota(datos.nota) : null;
    const ok = await ejecutar(
      () =>
        registrar.mutateAsync({
          sesionId: sesion.id,
          ingresoId: fila.asistencia.ingresoId,
          estado: datos.estado,
          ...(typeof nota === "number" ? { nota } : {}),
          ...(conMotivo && datos.motivo.trim() ? { motivo: datos.motivo.trim() } : {}),
        }),
      `${fila.nombre}: ${ETIQUETA_ESTADO_ASISTENCIA[datos.estado].toLowerCase()}`,
    );
    if (ok) onCerrar();
  };

  return (
    <Dialogo abierto={Boolean(fila)} titulo="Registrar asistencia" onCerrar={onCerrar} ancho={500}>
      {fila ? (
        <form
          className={css.form}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void enviar();
          }}
        >
          <div className={css.dialogoItem}>
            <b>{fila.nombre}</b>
            <span className="sub">
              Estado actual: {ETIQUETA_ESTADO_ASISTENCIA[fila.asistencia.estado]}
              {fila.bloqueadaPor.length ? " · no cumple los requisitos para aprobar" : ""}
            </span>
          </div>

          <fieldset className={css.opciones}>
            <legend>Resultado</legend>
            {ESTADOS_REGISTRO.map((estado, k) => (
              <label key={estado} className={css.opcion}>
                <input
                  type="radio"
                  name={`${id}-estado`}
                  value={estado}
                  checked={datos.estado === estado}
                  onChange={() => setDatos((d) => ({ ...d, estado }))}
                  data-foco-inicial={k === 0 ? "" : undefined}
                />
                <span>
                  <b>{estado === "inscrito" ? "Sin registro" : ETIQUETA_ESTADO_ASISTENCIA[estado]}</b>
                  <small>{AYUDA_ESTADO[estado]}</small>
                </span>
              </label>
            ))}
          </fieldset>

          {conNota ? (
            <div className="field">
              <label htmlFor={`${id}-nota`}>Nota (opcional)</label>
              <input
                id={`${id}-nota`}
                inputMode="decimal"
                placeholder="Por ejemplo: 6,5"
                className={css.nota}
                value={datos.nota}
                aria-invalid={Boolean(errores.nota)}
                aria-describedby={errores.nota ? `${id}-nota-err` : undefined}
                onChange={(e) => setDatos((d) => ({ ...d, nota: e.target.value }))}
              />
              {errores.nota ? (
                <span id={`${id}-nota-err`} className={css.errCampo}>
                  {errores.nota}
                </span>
              ) : null}
            </div>
          ) : null}

          {conMotivo ? (
            <div className="field">
              <label htmlFor={`${id}-motivo`}>Motivo{motivoObligatorio ? "" : " (opcional)"}</label>
              <textarea
                id={`${id}-motivo`}
                rows={2}
                maxLength={200}
                placeholder={datos.estado === "ausente" ? "Por ejemplo: licencia médica" : "Por ejemplo: no rindió la evaluación práctica"}
                value={datos.motivo}
                aria-invalid={Boolean(errores.motivo)}
                aria-describedby={errores.motivo ? `${id}-motivo-err` : undefined}
                onChange={(e) => setDatos((d) => ({ ...d, motivo: e.target.value }))}
              />
              {errores.motivo ? (
                <span id={`${id}-motivo-err`} className={css.errCampo}>
                  {errores.motivo}
                </span>
              ) : null}
            </div>
          ) : null}

          <AvisoError mensaje={error?.mensaje ?? null} onCerrar={limpiar}>
            {solicitudEpp ? <Link to={`/jefatura/solicitudes/${solicitudEpp}`}>Ver la solicitud de EPP (solo lectura)</Link> : null}
          </AvisoError>

          <div className={css.botones}>
            <Boton onClick={onCerrar} disabled={ocupado}>
              Cancelar
            </Boton>
            <Boton type="submit" variante="primario" disabled={ocupado}>
              {ocupado ? "Guardando…" : "Guardar"}
            </Boton>
          </div>
        </form>
      ) : null}
    </Dialogo>
  );
}
