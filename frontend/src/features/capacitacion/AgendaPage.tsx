/**
 * /capacitacion/agenda — calendario semanal (lunes a viernes) de las sesiones de curso.
 * La semana va en la URL (?semana=AAAA-MM-DD, cualquier día de la semana; por defecto la de la fecha de corte)
 * junto con los filtros (?curso=, ?grupo=). Bajo 760 px los días se apilan como lista.
 * Teclado: Tab recorre las sesiones; las flechas mueven entre sesiones del día (↑ ↓) y entre días (← →).
 */
import { useMemo, type KeyboardEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Boton } from "@/components/Boton";
import { Campo } from "@/components/Campo";
import { EstadoCarga } from "@/components/EstadoCarga";
import { useSesion } from "@/app/SesionContext";
import { resumenSesion, semanaDe, sumarSemanas } from "@/domain/capacitacion";
import { CURSOS, CURSO_IDS, CURSO_POR_ID } from "@/domain/constantes";
import { fmt, fmtCorto, fmtLargo, nombreDia } from "@/domain/fechas";
import type { Contexto, CursoId, Ingreso, IngresoId, SesionCurso } from "@/domain/types";
import { useContexto, useIngresos, useSesiones } from "@/services/queries";
import { COLOR_CURSO, filtrarSesiones, inscritosBloqueados, leerSemana, pendientesDeRegistro, sesionesPorDia } from "./apoyo";
import { EtiquetaCurso, LeyendaCursos } from "./comun";
import css from "./agenda.module.css";

export default function AgendaPage() {
  const [params, setParams] = useSearchParams();
  const contexto = useContexto();
  const sesionesQ = useSesiones();
  const ingresosQ = useIngresos();
  const { sesion: usuario } = useSesion();

  const ctx = contexto.data;
  const hoy = ctx?.hoy ?? "";
  const semana = useMemo(() => (hoy ? leerSemana(params.get("semana"), hoy) : null), [params, hoy]);
  const cursoParam = params.get("curso") ?? "";
  const cursoId = (CURSO_IDS as string[]).includes(cursoParam) ? (cursoParam as CursoId) : "";
  const grupoParam = params.get("grupo") ?? "";
  const grupoId = ctx?.grupos.some((g) => g.id === grupoParam) ? grupoParam : "";

  const ingresosPorId = useMemo(() => new Map<IngresoId, Ingreso>((ingresosQ.data ?? []).map((i) => [i.id, i])), [ingresosQ.data]);
  const filtradas = useMemo(() => filtrarSesiones(sesionesQ.data ?? [], { cursoId, grupoId }), [sesionesQ.data, cursoId, grupoId]);

  const error = contexto.error ?? sesionesQ.error;
  if (error) {
    return (
      <EstadoCarga
        error={error}
        onReintentar={() => {
          void contexto.refetch();
          void sesionesQ.refetch();
        }}
      />
    );
  }
  if (!ctx || !semana || !sesionesQ.data) return <EstadoCarga texto="Cargando agenda…" />;

  const porDia = sesionesPorDia(filtradas, semana);
  const enSemana = filtradas.filter((s) => s.fecha >= semana.inicio && s.fecha <= semana.fin);
  const pendientes = pendientesDeRegistro(filtradas, hoy);
  const semanaHoy = semanaDe(hoy);
  const esSemanaHoy = semana.inicio === semanaHoy.inicio;
  const persona = ctx.personas.find((p) => p.id === usuario.personaId)?.nombre;

  const cambiar = (cambios: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(cambios)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    setParams(p, { replace: false });
  };
  const irASemana = (inicio: string) => cambiar({ semana: inicio === semanaHoy.inicio ? null : inicio });

  // Sin sesiones en la semana: ofrecer la más cercana con sesiones (según filtros).
  const siguiente = enSemana.length ? null : filtradas.find((s) => s.fecha > semana.fin);
  const anterior = enSemana.length ? null : [...filtradas].reverse().find((s) => s.fecha < semana.inicio);

  return (
    <section className="view">
      <div className={css.cabecera}>
        <h1>Agenda de cursos</h1>
        <p>
          Corte: {fmtLargo(hoy)}
          {persona ? (
            <>
              {" "}
              · Operando como <b>{persona}</b>
            </>
          ) : null}
          . ACHS, CAEM online y Fácil en la primera semana; el CAEM práctico exige el EPP entregado.
        </p>
      </div>

      {pendientes.length ? <Pendientes pendientes={pendientes} ctx={ctx} /> : null}

      <div className="panel">
        <div className={css.barra}>
          <div className={css.navSemana}>
            <Boton aria-label="Semana anterior" onClick={() => irASemana(sumarSemanas(semana, -1).inicio)}>
              <span aria-hidden="true">←</span>
            </Boton>
            <Boton onClick={() => irASemana(semanaHoy.inicio)} disabled={esSemanaHoy} aria-label="Ir a la semana de la fecha de corte">
              Hoy
            </Boton>
            <Boton aria-label="Semana siguiente" onClick={() => irASemana(sumarSemanas(semana, 1).inicio)}>
              <span aria-hidden="true">→</span>
            </Boton>
            <h2 className={css.tituloSemana} aria-live="polite">
              {semana.etiqueta}
              <span className="sub">
                {enSemana.length} {enSemana.length === 1 ? "sesión" : "sesiones"}
                {esSemanaHoy ? " · semana actual" : ""}
              </span>
            </h2>
          </div>
          <div className={css.filtros}>
            <Campo etiqueta="Curso" htmlFor="ag-curso">
              <select id="ag-curso" value={cursoId} onChange={(e) => cambiar({ curso: e.target.value || null })}>
                <option value="">Todos los cursos</option>
                {CURSOS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo etiqueta="Grupo de ingreso" htmlFor="ag-grupo">
              <select id="ag-grupo" value={grupoId} onChange={(e) => cambiar({ grupo: e.target.value || null })}>
                <option value="">Todos los grupos</option>
                {[...ctx.grupos]
                  .sort((a, b) => a.diaD.localeCompare(b.diaD))
                  .map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nombre} (Día D {fmt(g.diaD)})
                    </option>
                  ))}
              </select>
            </Campo>
            {cursoId || grupoId ? (
              <Boton variante="link" className={css.limpiar} onClick={() => cambiar({ curso: null, grupo: null })}>
                Limpiar filtros
              </Boton>
            ) : null}
          </div>
        </div>

        <div className={css.leyenda}>
          <LeyendaCursos cursos={cursoId ? [cursoId] : CURSO_IDS} />
          <span className={css.marcasLeyenda} aria-hidden="true">
            <span className={css.mPendiente}>Asistencia por registrar</span>
            <span className={css.mBloqueo}>Técnicos sin requisitos</span>
          </span>
        </div>

        <p id="ag-ayuda" className={css.ayuda}>
          Usa Tab o las flechas para moverte entre sesiones; Enter abre el detalle.
        </p>
        <div className={css.semana} onKeyDown={navegarConFlechas} aria-describedby="ag-ayuda">
          {semana.dias.map((dia, d) => {
            const lista = porDia.get(dia) ?? [];
            const esHoy = dia === hoy;
            const idDia = `ag-dia-${dia}`;
            return (
              <section
                key={dia}
                className={[css.dia, esHoy && css.hoy, dia < hoy && css.pasado, !lista.length && css.vacio].filter(Boolean).join(" ")}
                aria-labelledby={idDia}
              >
                <h3 id={idDia} className={css.diaCab}>
                  <span className={css.diaNombre}>{nombreDia(dia)}</span>
                  <span className={css.diaFecha}>{fmt(dia)}</span>
                  {esHoy ? <span className={css.marcaHoy}>Hoy · corte</span> : null}
                  <span className={css.oculto}>
                    {lista.length ? `, ${lista.length} ${lista.length === 1 ? "sesión" : "sesiones"}` : ", sin sesiones"}
                  </span>
                </h3>
                {lista.length ? (
                  <ol className={css.lista}>
                    {lista.map((s, i) => (
                      <li key={s.id}>
                        <BloqueSesion sesion={s} ctx={ctx} pos={`${d}-${i}`} bloqueados={inscritosBloqueados(s, ingresosPorId)} />
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className={css.sinSesiones}>Sin sesiones</p>
                )}
              </section>
            );
          })}
        </div>

        {!enSemana.length && (siguiente || anterior) ? (
          <div className={css.saltar}>
            <span className="sub">No hay sesiones esta semana{cursoId || grupoId ? " con estos filtros" : ""}.</span>
            {anterior ? (
              <Boton pequeno onClick={() => irASemana(semanaDe(anterior.fecha).inicio)}>
                ← Semana del {fmt(semanaDe(anterior.fecha).inicio)}
              </Boton>
            ) : null}
            {siguiente ? (
              <Boton pequeno onClick={() => irASemana(semanaDe(siguiente.fecha).inicio)}>
                Semana del {fmt(semanaDe(siguiente.fecha).inicio)} →
              </Boton>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** Bloque de una sesión en el calendario: curso, horario, grupo, lugar, cupo, encargado y alertas. */
function BloqueSesion({ sesion: s, ctx, pos, bloqueados }: { sesion: SesionCurso; ctx: Contexto; pos: string; bloqueados: number }) {
  const r = resumenSesion(s, ctx.hoy);
  const grupo = ctx.grupos.find((g) => g.id === s.grupoId)?.nombre ?? s.grupoId;
  const encargado = ctx.personas.find((p) => p.id === s.encargadoId)?.nombre ?? s.encargadoId;
  const curso = CURSO_POR_ID[s.cursoId];
  const lleno = r.ocupados >= s.cupo;
  const porcentaje = Math.min(100, Math.round((r.ocupados / s.cupo) * 100));
  const futuraConBloqueo = bloqueados > 0 && (!r.realizada || r.sinRegistrar > 0);
  return (
    <Link
      to={`/capacitacion/sesiones/${encodeURIComponent(s.id)}`}
      className={[css.bloque, r.sinRegistrar ? css.conPendiente : ""].join(" ")}
      style={{ ["--curso" as string]: COLOR_CURSO[s.cursoId] }}
      data-pos={pos}
    >
      <span className={css.bLinea1}>
        <EtiquetaCurso cursoId={s.cursoId} />
        <span className={css.hora}>
          {s.horaInicio}–{s.horaFin}
        </span>
      </span>
      <span className={css.grupo}>{grupo}</span>
      <span className={css.lugar} title={s.lugar}>
        {s.modalidad === "online" ? "En línea" : s.lugar}
      </span>
      <span className={css.cupo}>
        <span className={css.cupoBarra} aria-hidden="true">
          <span style={{ width: `${porcentaje}%` }} />
        </span>
        <span className={lleno ? css.lleno : undefined}>
          {r.ocupados}/{s.cupo}
          <span className={css.oculto}> cupos usados{lleno ? ", sin cupo" : ""}</span>
        </span>
      </span>
      <span className={css.encargado}>A cargo: {encargado}</span>
      {r.sinRegistrar || futuraConBloqueo || (r.realizada && !r.sinRegistrar && s.inscritos.length) ? (
        <span className={css.alertas}>
          {r.sinRegistrar ? <span className={css.aPendiente}>{r.sinRegistrar} por registrar</span> : null}
          {futuraConBloqueo ? (
            <span className={css.aBloqueo}>
              {bloqueados} sin requisitos{curso.id === "caemPr" ? " (EPP)" : ""}
            </span>
          ) : null}
          {r.realizada && !r.sinRegistrar && s.inscritos.length ? <span className={css.aListo}>Registrada</span> : null}
        </span>
      ) : null}
    </Link>
  );
}

/** Sesiones ya realizadas con asistencia sin registrar (todas las semanas). */
function Pendientes({ pendientes, ctx }: { pendientes: { sesion: SesionCurso; sinRegistrar: number }[]; ctx: Contexto }) {
  const total = pendientes.reduce((n, p) => n + p.sinRegistrar, 0);
  return (
    <div className={css.pendientes} role="region" aria-labelledby="ag-pend">
      <h2 id="ag-pend">
        Asistencia por registrar: {total} {total === 1 ? "técnico" : "técnicos"} en {pendientes.length}{" "}
        {pendientes.length === 1 ? "sesión" : "sesiones"}
      </h2>
      <ul>
        {pendientes.map(({ sesion: s, sinRegistrar }) => (
          <li key={s.id}>
            <Link to={`/capacitacion/sesiones/${encodeURIComponent(s.id)}`}>
              <EtiquetaCurso cursoId={s.cursoId} />
              <span>
                {ctx.grupos.find((g) => g.id === s.grupoId)?.nombre ?? s.grupoId} · {s.fecha === ctx.hoy ? "hoy" : fmtCorto(s.fecha)}
              </span>
              <b>{sinRegistrar} sin registrar</b>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Flechas: ↑ ↓ dentro del día, ← → al día anterior o siguiente con sesiones. */
function navegarConFlechas(e: KeyboardEvent<HTMLDivElement>) {
  const el = (e.target as HTMLElement).closest<HTMLElement>("[data-pos]");
  if (!el || !["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
  const [d, i] = (el.dataset.pos ?? "0-0").split("-").map(Number);
  const raiz = e.currentTarget;
  const enDia = (dd: number) => [...raiz.querySelectorAll<HTMLElement>(`[data-pos^="${dd}-"]`)];
  let destino: HTMLElement | undefined;
  if (e.key === "ArrowDown") destino = enDia(d)[i + 1];
  else if (e.key === "ArrowUp") destino = enDia(d)[i - 1];
  else {
    const paso = e.key === "ArrowRight" ? 1 : -1;
    for (let dd = d + paso; dd >= 0 && dd < 5 && !destino; dd += paso) {
      const l = enDia(dd);
      if (l.length) destino = l[Math.min(i, l.length - 1)];
    }
  }
  if (destino) {
    e.preventDefault();
    destino.focus();
  }
}
