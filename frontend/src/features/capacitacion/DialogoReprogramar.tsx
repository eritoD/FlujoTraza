/**
 * Diálogo para mover a un técnico a otra sesión del mismo curso o a una fecha nueva (el servidor reutiliza
 * una sesión de esa fecha con cupo o crea una). Motivo obligatorio, con atajos de motivos frecuentes.
 * "conflicto" (sin cupo) y validaciones del servidor se muestran dentro del diálogo.
 */
import { useEffect, useId, useMemo, useState } from "react";
import { Boton } from "@/components/Boton";
import { CURSO_POR_ID } from "@/domain/constantes";
import { fmt, fmtCorto } from "@/domain/fechas";
import type { Contexto, SesionCurso } from "@/domain/types";
import { ApiError } from "@/services/api";
import { useReprogramarCurso } from "@/services/queries";
import {
  MOTIVOS_FRECUENTES,
  destinosReprogramacion,
  fechaMinimaReprogramacion,
  validarReprogramacion,
  type DatosReprogramacion,
  type ErroresForm,
  type FilaAsistencia,
} from "./apoyo";
import { AvisoError, Dialogo, useAccion } from "./comun";
import css from "./sesion.module.css";

interface Props {
  fila: FilaAsistencia | null;
  sesion: SesionCurso;
  sesiones: readonly SesionCurso[];
  ctx: Contexto;
  onCerrar: () => void;
}

function motivoSugerido(f: FilaAsistencia): string {
  if (f.bloqueadaPor.includes("epp")) return MOTIVOS_FRECUENTES[0];
  if (f.asistencia.estado === "ausente") return f.asistencia.motivo ? `No asistió: ${f.asistencia.motivo}` : MOTIVOS_FRECUENTES[1];
  if (f.asistencia.estado === "reprobado") return MOTIVOS_FRECUENTES[2];
  return "";
}

export function DialogoReprogramar({ fila, sesion, sesiones, ctx, onCerrar }: Props) {
  const reprogramar = useReprogramarCurso();
  const { ejecutar, error, limpiar, ocupado } = useAccion();
  const id = useId();
  const [errores, setErrores] = useState<ErroresForm>({});
  const [datos, setDatos] = useState<DatosReprogramacion>({ modo: "sesion", sesionDestinoId: "", nuevaFecha: "", motivo: "" });

  const diaD = fila?.ingreso?.diaD ?? sesion.fecha;
  const destinos = useMemo(
    () =>
      fila
        ? destinosReprogramacion(sesiones, { cursoId: sesion.cursoId, ingresoId: fila.asistencia.ingresoId, diaD, hoy: ctx.hoy }).filter(
            (d) => d.sesion.id !== sesion.id,
          )
        : [],
    [fila, sesiones, sesion, diaD, ctx.hoy],
  );
  const minima = fechaMinimaReprogramacion(diaD, ctx.hoy, ctx.feriados);

  useEffect(() => {
    if (!fila) return;
    const primera = destinos.find((d) => d.cupoLibre > 0);
    setDatos({ modo: primera ? "sesion" : "fecha", sesionDestinoId: primera?.sesion.id ?? "", nuevaFecha: "", motivo: motivoSugerido(fila) });
    setErrores({});
    limpiar();
    // Solo al abrir para otra fila: los destinos se recalculan con cada refresco de datos.
  }, [fila, limpiar]);

  const curso = CURSO_POR_ID[sesion.cursoId];
  const grupoDe = (s: SesionCurso) => ctx.grupos.find((g) => g.id === s.grupoId)?.nombre ?? s.grupoId;

  const enviar = async () => {
    if (!fila) return;
    const e = validarReprogramacion(datos, { minima, feriados: ctx.feriados, destinos });
    setErrores(e);
    if (Object.keys(e).length) {
      document.getElementById(`${id}-${Object.keys(e)[0]}`)?.focus();
      return;
    }
    const base = { ingresoId: fila.asistencia.ingresoId, cursoId: sesion.cursoId, motivo: datos.motivo.trim() };
    const r = await ejecutar(
      () =>
        reprogramar.mutateAsync(
          datos.modo === "sesion" ? { ...base, sesionDestinoId: datos.sesionDestinoId } : { ...base, nuevaFecha: datos.nuevaFecha },
        ),
      (destino) => `${fila.nombre} quedó inscrito en ${curso.nombre} el ${fmt(destino.fecha)}`,
    );
    if (r) onCerrar();
  };

  const errCampos = error?.e instanceof ApiError ? (error.e.detalle?.campos as Record<string, string> | undefined) : undefined;

  return (
    <Dialogo abierto={Boolean(fila)} titulo={`Reprogramar ${curso.nombre}`} onCerrar={onCerrar} ancho={540}>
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
              Hoy en la sesión del {fmtCorto(sesion.fecha)} ({grupoDe(sesion)}). Día D: {fmt(diaD)}. Su inscripción aquí quedará como
              “Reprogramado”.
            </span>
          </div>

          <fieldset className={css.opciones}>
            <legend>Destino</legend>
            <label className={css.opcion}>
              <input
                type="radio"
                name={`${id}-modo`}
                checked={datos.modo === "sesion"}
                disabled={!destinos.length}
                onChange={() => setDatos((d) => ({ ...d, modo: "sesion" }))}
                data-foco-inicial=""
              />
              <span>
                <b>Otra sesión de {curso.nombre}</b>
                <small>{destinos.length ? `${destinos.length} disponibles desde el ${fmt(minima)}` : "No hay sesiones futuras de este curso."}</small>
              </span>
            </label>
            <label className={css.opcion}>
              <input type="radio" name={`${id}-modo`} checked={datos.modo === "fecha"} onChange={() => setDatos((d) => ({ ...d, modo: "fecha" }))} />
              <span>
                <b>Nueva fecha</b>
                <small>Usa una sesión de ese día con cupo o crea una con el mismo horario y lugar.</small>
              </span>
            </label>
          </fieldset>

          {datos.modo === "sesion" ? (
            <div className="field">
              <label htmlFor={`${id}-destino`}>Sesión</label>
              <select
                id={`${id}-destino`}
                value={datos.sesionDestinoId}
                aria-invalid={Boolean(errores.destino)}
                aria-describedby={errores.destino ? `${id}-destino-err` : undefined}
                onChange={(e) => setDatos((d) => ({ ...d, sesionDestinoId: e.target.value }))}
              >
                <option value="">Elige una sesión…</option>
                {destinos.map(({ sesion: s, cupoLibre }) => (
                  <option key={s.id} value={s.id} disabled={cupoLibre <= 0}>
                    {fmtCorto(s.fecha)} · {s.horaInicio}–{s.horaFin} · {grupoDe(s)} ·{" "}
                    {cupoLibre <= 0 ? "sin cupo" : `${cupoLibre} ${cupoLibre === 1 ? "cupo libre" : "cupos libres"}`}
                  </option>
                ))}
              </select>
              {errores.destino || errCampos?.destino ? (
                <span id={`${id}-destino-err`} className={css.errCampo}>
                  {errores.destino ?? errCampos?.destino}
                </span>
              ) : null}
            </div>
          ) : (
            <div className="field">
              <label htmlFor={`${id}-nuevaFecha`}>Fecha (lunes a viernes, desde el {fmt(minima)})</label>
              <input
                id={`${id}-nuevaFecha`}
                type="date"
                min={minima}
                className={css.fecha}
                value={datos.nuevaFecha}
                aria-invalid={Boolean(errores.nuevaFecha)}
                aria-describedby={errores.nuevaFecha ? `${id}-nuevaFecha-err` : undefined}
                onChange={(e) => setDatos((d) => ({ ...d, nuevaFecha: e.target.value }))}
              />
              {errores.nuevaFecha || errCampos?.nuevaFecha ? (
                <span id={`${id}-nuevaFecha-err`} className={css.errCampo}>
                  {errores.nuevaFecha ?? errCampos?.nuevaFecha}
                </span>
              ) : null}
            </div>
          )}

          <div className="field">
            <label htmlFor={`${id}-motivo`}>Motivo</label>
            <textarea
              id={`${id}-motivo`}
              rows={2}
              maxLength={200}
              value={datos.motivo}
              aria-invalid={Boolean(errores.motivo)}
              aria-describedby={`${id}-atajos${errores.motivo ? ` ${id}-motivo-err` : ""}`}
              onChange={(e) => setDatos((d) => ({ ...d, motivo: e.target.value }))}
            />
            {errores.motivo ? (
              <span id={`${id}-motivo-err`} className={css.errCampo}>
                {errores.motivo}
              </span>
            ) : null}
            <div className={css.atajos} id={`${id}-atajos`} role="group" aria-label="Motivos frecuentes">
              {MOTIVOS_FRECUENTES.map((m) => (
                <button key={m} type="button" aria-pressed={datos.motivo === m} onClick={() => setDatos((d) => ({ ...d, motivo: m }))}>
                  {m}
                </button>
              ))}
            </div>
          </div>

          <AvisoError mensaje={error?.mensaje ?? null} onCerrar={limpiar} />

          <div className={css.botones}>
            <Boton onClick={onCerrar} disabled={ocupado}>
              Cancelar
            </Boton>
            <Boton type="submit" variante="primario" disabled={ocupado}>
              {ocupado ? "Reprogramando…" : "Reprogramar"}
            </Boton>
          </div>
        </form>
      ) : null}
    </Dialogo>
  );
}
