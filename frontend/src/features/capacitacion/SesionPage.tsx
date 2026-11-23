/**
 * /capacitacion/sesiones/:sesionId — detalle de una sesión de curso: datos, inscritos con su estado,
 * registro de asistencia (uno a uno o "aprobar a todos los pendientes") y reprogramación.
 * Sesiones futuras: el registro queda deshabilitado con su explicación (sí se puede reprogramar).
 */
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Boton } from "@/components/Boton";
import { Chip } from "@/components/Chip";
import { EstadoCarga } from "@/components/EstadoCarga";
import { Panel } from "@/components/Panel";
import { resumenSesion, semanaDe } from "@/domain/capacitacion";
import { CURSO_POR_ID, ETIQUETA_ESTADO_ASISTENCIA } from "@/domain/constantes";
import { fmt, fmtCorto, fmtDecimal, fmtLargo } from "@/domain/fechas";
import type { Contexto, CursoId, EstadoAsistencia, Ingreso, IngresoId, Nivel, SesionCurso } from "@/domain/types";
import { ApiError } from "@/services/api";
import { useContexto, useIngresos, useRegistrarAsistencia, useSesionCurso, useSesiones } from "@/services/queries";
import { candidatosAprobacion, COLOR_CURSO, filasSesion, mensajeCapacitacion, textoEspera, textoFalta, type FilaAsistencia } from "./apoyo";
import { AvisoError, Dialogo, useAccion } from "./comun";
import { DialogoRegistro } from "./DialogoRegistro";
import { DialogoReprogramar } from "./DialogoReprogramar";
import css from "./sesion.module.css";

const NIVEL_ESTADO: Record<EstadoAsistencia, Nivel> = {
  inscrito: "neutral",
  asistio: "warn",
  aprobado: "ok",
  reprobado: "crit",
  ausente: "crit",
  reprogramado: "neutral",
};

export default function SesionPage() {
  const { sesionId = "" } = useParams();
  const contexto = useContexto();
  const sesionQ = useSesionCurso(sesionId);
  const sesionesQ = useSesiones();
  const ingresosQ = useIngresos();
  const registrar = useRegistrarAsistencia();
  const accion = useAccion();
  const [registro, setRegistro] = useState<FilaAsistencia | null>(null);
  const [reprogramacion, setReprogramacion] = useState<FilaAsistencia | null>(null);
  const [masiva, setMasiva] = useState(false);
  const [errorIngreso, setErrorIngreso] = useState<Ingreso | undefined>(undefined);

  const ctx = contexto.data;
  const sesion = sesionQ.data;
  const ingresosPorId = useMemo(() => new Map<IngresoId, Ingreso>((ingresosQ.data ?? []).map((i) => [i.id, i])), [ingresosQ.data]);
  const filas = useMemo(
    () => (sesion && ctx ? filasSesion(sesion, ingresosPorId, sesionesQ.data ?? [sesion], ctx.hoy) : []),
    [sesion, ctx, ingresosPorId, sesionesQ.data],
  );

  if (sesionQ.error instanceof ApiError && sesionQ.error.codigo === "no_encontrado") {
    return (
      <section className="view">
        <Link to="/capacitacion/agenda" className={css.volver}>
          Agenda
        </Link>
        <Panel titulo="Sesión no encontrada">
          <p>La sesión “{sesionId}” no existe o fue eliminada.</p>
        </Panel>
      </section>
    );
  }
  const error = contexto.error ?? sesionQ.error ?? ingresosQ.error;
  if (error) return <EstadoCarga error={error} onReintentar={() => void Promise.all([contexto.refetch(), sesionQ.refetch(), ingresosQ.refetch()])} />;
  if (!ctx || !sesion || !ingresosQ.data) return <EstadoCarga texto="Cargando sesión…" />;

  const r = resumenSesion(sesion, ctx.hoy);
  const curso = CURSO_POR_ID[sesion.cursoId];
  const grupo = ctx.grupos.find((g) => g.id === sesion.grupoId);
  const persona = (id?: string) => (id ? (ctx.personas.find((p) => p.id === id)?.nombre ?? id) : null);
  const futura = !r.realizada;
  const candidatos = candidatosAprobacion(filas);
  const bloqueados = filas.filter((f) => f.bloqueadaPor.length && (f.asistencia.estado === "inscrito" || f.asistencia.estado === "asistio"));
  const semanaAgenda = semanaDe(sesion.fecha).inicio;

  const aprobar = async (f: FilaAsistencia) => {
    setErrorIngreso(f.ingreso);
    await accion.ejecutar(
      () => registrar.mutateAsync({ sesionId: sesion.id, ingresoId: f.asistencia.ingresoId, estado: "aprobado" }),
      `${f.nombre} aprobó ${curso.nombre}`,
    );
  };

  const aprobarTodos = async () => {
    const fallos: string[] = [];
    let ok = 0;
    setErrorIngreso(undefined);
    await accion.ejecutar(async () => {
      for (const f of candidatos.aprobables) {
        try {
          await registrar.mutateAsync({ sesionId: sesion.id, ingresoId: f.asistencia.ingresoId, estado: "aprobado" });
          ok++;
        } catch (e) {
          fallos.push(`${f.nombre}: ${mensajeCapacitacion(e)}`);
        }
      }
      if (fallos.length) throw new Error(`Se aprobaron ${ok} de ${candidatos.aprobables.length}. ${fallos.join(" ")}`);
    }, `${candidatos.aprobables.length} técnicos aprobados en ${curso.nombre}`);
    setMasiva(false);
  };

  const idFutura = "ses-futura";
  const solicitudError =
    accion.error?.e instanceof ApiError && accion.error.e.codigo === "tarea_bloqueada" ? errorIngreso?.tareas.epp.solicitudId : undefined;

  return (
    <section className="view">
      <Link to={`/capacitacion/agenda${semanaAgenda === semanaDe(ctx.hoy).inicio ? "" : `?semana=${semanaAgenda}`}`} className={css.volver}>
        Agenda · semana {semanaDe(sesion.fecha).etiqueta}
      </Link>

      <div className={`panel ${css.encabezado}`} style={{ ["--curso" as string]: COLOR_CURSO[sesion.cursoId] }}>
        <div className={css.titulo}>
          <h1>
            {curso.nombre} <span className={css.tituloGrupo}>· {grupo?.nombre ?? sesion.grupoId}</span>
          </h1>
          {sesion.fecha === ctx.hoy ? (
            <Chip nivel="warn">Hoy</Chip>
          ) : futura ? (
            <Chip nivel="neutral">Próxima</Chip>
          ) : (
            <Chip nivel={r.sinRegistrar ? "warn" : "ok"}>{r.sinRegistrar ? "Realizada · por registrar" : "Realizada"}</Chip>
          )}
        </div>
        <dl className={css.datos}>
          <div>
            <dt>Fecha</dt>
            <dd className={css.capital}>{fmtLargo(sesion.fecha)}</dd>
          </div>
          <div>
            <dt>Horario</dt>
            <dd>
              {sesion.horaInicio}–{sesion.horaFin}
            </dd>
          </div>
          <div>
            <dt>{sesion.modalidad === "online" ? "Modalidad" : "Lugar"}</dt>
            <dd>
              {sesion.modalidad === "online" ? "En línea · " : ""}
              {sesion.lugar}
            </dd>
          </div>
          <div>
            <dt>Cupo</dt>
            <dd>
              {r.ocupados} de {sesion.cupo} · {r.cupoLibre} {r.cupoLibre === 1 ? "libre" : "libres"}
            </dd>
          </div>
          <div>
            <dt>Persona a cargo</dt>
            <dd>{persona(sesion.encargadoId)}</dd>
          </div>
          <div>
            <dt>Relator</dt>
            <dd>{persona(sesion.relatorId) ?? (sesion.modalidad === "online" ? "Plataforma en línea" : "Externo")}</dd>
          </div>
          <div>
            <dt>Grupo · Día D</dt>
            <dd>
              {grupo?.nombre ?? sesion.grupoId} · {fmt(grupo?.diaD)}
            </dd>
          </div>
          <div>
            <dt>Resultado</dt>
            <dd className={css.conteos}>
              {(["aprobado", "asistio", "reprobado", "ausente", "inscrito", "reprogramado"] as EstadoAsistencia[])
                .filter((e) => r.porEstado[e])
                .map((e) => (
                  <span key={e}>
                    {e === "inscrito" && r.realizada ? "Sin registrar" : ETIQUETA_ESTADO_ASISTENCIA[e]}: <b>{r.porEstado[e]}</b>
                  </span>
                ))}
              {!sesion.inscritos.length ? <span>Sin inscritos</span> : null}
            </dd>
          </div>
        </dl>
      </div>

      {futura ? (
        <p id={idFutura} className={css.aviso}>
          La sesión es el {fmtCorto(sesion.fecha)}: la asistencia se podrá registrar desde ese día. Mientras tanto puedes reprogramar a quien
          no pueda asistir.
        </p>
      ) : null}
      {bloqueados.length ? (
        <p className={`${css.aviso} ${css.avisoCrit}`}>
          {bloqueados.length === 1 ? "1 técnico no cumple" : `${bloqueados.length} técnicos no cumplen`} los requisitos de {curso.nombre}:
          falta {textoEspera([...new Set(bloqueados.flatMap((f) => f.bloqueadaPor))])}. No se podrá aprobar hasta que se cierre; si no
          alcanza para esta sesión, {bloqueados.length === 1 ? "reprográmalo" : "reprográmalos"}.
        </p>
      ) : null}

      <AvisoError mensaje={accion.error?.mensaje ?? null} onCerrar={accion.limpiar}>
        {solicitudError ? <Link to={`/jefatura/solicitudes/${solicitudError}`}>Ver la solicitud de EPP de {errorIngreso?.tecnico.nombre} (solo lectura)</Link> : null}
      </AvisoError>

      <Panel
        titulo={`Inscritos (${sesion.inscritos.length})`}
        bajada={futura ? "Registro disponible desde el día de la sesión." : "“Aprobar” cierra la tarea del curso con la fecha de la sesión."}
        acciones={
          !futura && candidatos.aprobables.length > 1 ? (
            <Boton variante="primario" onClick={() => setMasiva(true)} disabled={accion.ocupado}>
              Aprobar a los {candidatos.aprobables.length} pendientes
            </Boton>
          ) : null
        }
        conCuerpo={false}
      >
        {filas.length ? (
          <div className={css.tablaWrap}>
            <table className={css.tabla}>
              <thead>
                <tr>
                  <th scope="col">Técnico</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Situación</th>
                  <th scope="col" className={css.cAcciones}>
                    <span className={css.oculto}>Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filas.map((f) => (
                  <FilaInscrito
                    key={f.asistencia.ingresoId}
                    fila={f}
                    ctx={ctx}
                    sesiones={sesionesQ.data ?? []}
                    sesionCurso={sesion.cursoId}
                    futura={futura}
                    idFutura={idFutura}
                    ocupado={accion.ocupado}
                    onAprobar={() => void aprobar(f)}
                    onRegistrar={() => setRegistro(f)}
                    onReprogramar={() => setReprogramacion(f)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">No hay técnicos inscritos en esta sesión.</div>
        )}
      </Panel>

      <DialogoRegistro fila={registro} sesion={sesion} onCerrar={() => setRegistro(null)} />
      <DialogoReprogramar
        fila={reprogramacion}
        sesion={sesion}
        sesiones={sesionesQ.data ?? []}
        ctx={ctx}
        onCerrar={() => setReprogramacion(null)}
      />
      <Dialogo abierto={masiva} titulo={`Aprobar ${curso.nombre}`} onCerrar={() => setMasiva(false)}>
        <p>
          Se registrará “Aprobado” para {candidatos.aprobables.length} técnicos y se cerrará su tarea de {curso.nombre} con fecha{" "}
          {fmt(sesion.fecha)}:
        </p>
        <ul className={css.listaNombres}>
          {candidatos.aprobables.map((f) => (
            <li key={f.asistencia.ingresoId}>{f.nombre}</li>
          ))}
        </ul>
        {candidatos.excluidos.length ? (
          <div className={css.excluidos}>
            <b>Quedan fuera ({candidatos.excluidos.length}):</b>
            <ul className={css.listaNombres}>
              {candidatos.excluidos.map(({ fila, razon }) => (
                <li key={fila.asistencia.ingresoId}>
                  {fila.nombre}: {razon}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <p className="sub">Si alguien no asistió, cancela y registra su resultado uno a uno.</p>
        <div className={css.botones}>
          <Boton onClick={() => setMasiva(false)} disabled={accion.ocupado}>
            Cancelar
          </Boton>
          <Boton variante="primario" onClick={() => void aprobarTodos()} disabled={accion.ocupado} data-foco-inicial="">
            {accion.ocupado ? "Aprobando…" : `Aprobar a ${candidatos.aprobables.length}`}
          </Boton>
        </div>
      </Dialogo>
    </section>
  );
}

interface FilaProps {
  fila: FilaAsistencia;
  ctx: Contexto;
  sesiones: readonly SesionCurso[];
  sesionCurso: CursoId;
  futura: boolean;
  idFutura: string;
  ocupado: boolean;
  onAprobar: () => void;
  onRegistrar: () => void;
  onReprogramar: () => void;
}

function FilaInscrito({ fila: f, ctx, sesiones, sesionCurso, futura, idFutura, ocupado, onAprobar, onRegistrar, onReprogramar }: FilaProps) {
  const a = f.asistencia;
  const proyecto = f.ingreso ? (ctx.proyectos.find((p) => p.id === f.ingreso!.proyectoId)?.nombre ?? f.ingreso.proyectoId) : "";
  const destino = a.reprogramadaA ? sesiones.find((s) => s.id === a.reprogramadaA) : undefined;
  const pendiente = a.estado === "inscrito" || a.estado === "asistio";
  const sinRegistrar = a.estado === "inscrito" && !futura;
  const solicitud = f.bloqueadaPor.includes("epp") ? f.ingreso?.tareas.epp.solicitudId : undefined;

  return (
    <tr className={a.estado === "reprogramado" ? css.filaApagada : undefined}>
      <td>
        <b className={css.nombre}>{f.nombre}</b>
        <span className="sub">
          {proyecto}
          {f.ingreso ? ` · Día D ${fmt(f.ingreso.diaD)}` : ""}
        </span>
      </td>
      <td data-etiqueta="Estado">
        <Chip nivel={sinRegistrar ? "warn" : NIVEL_ESTADO[a.estado]}>{sinRegistrar ? "Sin registrar" : ETIQUETA_ESTADO_ASISTENCIA[a.estado]}</Chip>
        {a.nota != null ? <span className={css.nota}>Nota {fmtDecimal(a.nota)}</span> : null}
        {a.motivo ? <span className={css.motivo}>{a.motivo}</span> : null}
      </td>
      <td data-etiqueta="Situación">
        <div className={css.situacion}>
          {a.estado === "reprogramado" && destino ? (
            <span>
              Movido a la sesión del{" "}
              <Link to={`/capacitacion/sesiones/${encodeURIComponent(destino.id)}`}>{fmtCorto(destino.fecha)}</Link>
            </span>
          ) : null}
          {f.vigenteEnOtra ? (
            <span>
              {ETIQUETA_ESTADO_ASISTENCIA[f.vigenteEnOtra.asistencia.estado]} en la sesión del{" "}
              <Link to={`/capacitacion/sesiones/${encodeURIComponent(f.vigenteEnOtra.sesion.id)}`}>{fmtCorto(f.vigenteEnOtra.sesion.fecha)}</Link>
            </span>
          ) : null}
          {f.debeReprogramar ? <span className="warn-t">Debe reprogramarse</span> : null}
          {pendiente && f.bloqueadaPor.length ? (
            <span className="crit-t">
              {f.bloqueadaPor.map(textoFalta).join(" · ")}
              {solicitud ? (
                <>
                  {" · "}
                  <Link to={`/jefatura/solicitudes/${solicitud}`} className={css.enlaceCrit}>
                    Ver solicitud
                  </Link>
                </>
              ) : null}
            </span>
          ) : null}
          {a.estado === "aprobado" && f.cursoCerradoEl ? <span className="sub">Tarea cerrada el {fmt(f.cursoCerradoEl)}</span> : null}
          {!f.vigenteEnOtra && !f.debeReprogramar && !(pendiente && f.bloqueadaPor.length) && a.estado !== "aprobado" && a.estado !== "reprogramado" ? (
            <span className={f.ingreso && sesionCurso === "caemPr" ? css.listo : "sub"}>
              {f.ingreso && sesionCurso === "caemPr" ? "EPP y CAEM online listos" : "—"}
            </span>
          ) : null}
        </div>
      </td>
      <td className={css.cAcciones}>
        <div className={css.acciones}>
          {a.estado !== "reprogramado" && !f.vigenteEnOtra && a.estado !== "aprobado" ? (
            <Boton
              pequeno
              className={f.bloqueadaPor.length ? undefined : css.aprobar}
              onClick={onAprobar}
              disabled={futura || ocupado || !f.puedeRegistrar}
              aria-describedby={futura ? idFutura : undefined}
              aria-label={`Aprobar a ${f.nombre}`}
            >
              Aprobar
            </Boton>
          ) : null}
          {a.estado !== "reprogramado" && !f.vigenteEnOtra && !futura ? (
            <Boton
              pequeno
              onClick={onRegistrar}
              disabled={futura || ocupado || !f.puedeRegistrar}
              aria-describedby={futura ? idFutura : undefined}
              aria-label={`${a.estado === "aprobado" ? "Cambiar resultado" : "Otro resultado"} de ${f.nombre}`}
            >
              {a.estado === "aprobado" ? "Cambiar…" : "Otro resultado…"}
            </Boton>
          ) : null}
          {f.puedeReprogramar ? (
            <Boton pequeno onClick={onReprogramar} disabled={ocupado} aria-label={`Reprogramar a ${f.nombre}`}>
              Reprogramar…
            </Boton>
          ) : null}
        </div>
      </td>
    </tr>
  );
}
