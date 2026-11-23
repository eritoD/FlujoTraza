/**
 * /capacitacion/cumplimiento — KPI de Capacitación (metricasCapacitacion): cursos a tiempo por curso,
 * reprogramaciones y ausencias, días hábiles del Día D al fin de la inducción (Fácil y CAEM práctico
 * cerrados) y asistencia en sesiones realizadas. Gráficos SVG simples con tokens del tema y tooltips [data-tip].
 */
import { Fragment, useMemo } from "react";
import { Link } from "react-router-dom";
import { EstadoCarga } from "@/components/EstadoCarga";
import { Panel } from "@/components/Panel";
import { metricasCapacitacion, type MetricasCapacitacion } from "@/domain/capacitacion";
import { META_CUMPLIMIENTO } from "@/domain/constantes";
import { fmtDecimal, fmtLargo } from "@/domain/fechas";
import { TEXTO_NIVEL } from "@/domain/metricas";
import { useContexto, useIngresos, useSesiones } from "@/services/queries";
import { COLOR_CURSO, distribucionInduccion } from "./apoyo";
import { EtiquetaCurso } from "./comun";
import comun from "./comun.module.css";
import css from "./cumplimiento.module.css";

export default function CumplimientoCapacitacionPage() {
  const contexto = useContexto();
  const ingresosQ = useIngresos();
  const sesionesQ = useSesiones();
  const ctx = contexto.data;

  const datos = useMemo(() => {
    if (!ctx || !ingresosQ.data || !sesionesQ.data) return null;
    return {
      m: metricasCapacitacion(ingresosQ.data, sesionesQ.data, ctx.hoy, ctx.feriados),
      dist: distribucionInduccion(ingresosQ.data, ctx.feriados),
    };
  }, [ctx, ingresosQ.data, sesionesQ.data]);

  const error = contexto.error ?? ingresosQ.error ?? sesionesQ.error;
  if (error) {
    return <EstadoCarga error={error} onReintentar={() => void Promise.all([contexto.refetch(), ingresosQ.refetch(), sesionesQ.refetch()])} />;
  }
  if (!ctx || !datos) return <EstadoCarga texto="Calculando cumplimiento…" />;
  const { m, dist } = datos;

  return (
    <section className="view">
      <div className={css.cabecera}>
        <h1>Cumplimiento de Capacitación</h1>
        <p>
          Corte: {fmtLargo(ctx.hoy)}. Cuentan los cursos cuyo plazo ya llegó; los bloqueados por otra área (CAEM práctico sin EPP) no se
          imputan a Capacitación.
        </p>
      </div>

      <Kpis m={m} />

      <div className="grid g-2">
        <Panel titulo="A tiempo por curso" bajada={`Cerrados dentro del plazo sobre los exigibles. Meta: ${META_CUMPLIMIENTO}%.`}>
          <BarrasCursos m={m} />
        </Panel>
        <Panel
          titulo="Días hasta terminar la inducción"
          bajada={`Días hábiles desde el Día D hasta cerrar Fácil y CAEM práctico. Meta: D+${m.induccion.meta}.`}
        >
          <Histograma dist={dist} meta={m.induccion.meta} />
        </Panel>
      </div>

      <div className="grid g-2">
        <Panel titulo="Asistencia en sesiones realizadas" bajada="Técnicos con resultado registrado y los que siguen sin registrar.">
          <Asistencia m={m} />
        </Panel>
        <Panel titulo="Incidencias por curso" bajada="Historial de asistencia: cada reprogramación, ausencia o reprobación cuenta una vez." conCuerpo={false}>
          <TablaIncidencias m={m} />
        </Panel>
      </div>
    </section>
  );
}

function Kpis({ m }: { m: MetricasCapacitacion }) {
  const ind = m.induccion;
  const a = m.asistencia;
  return (
    <div className={`kpis ${comun.kpis4}`}>
      <div className="kpi" data-variante="rosa">
        <span className="k-l">Cursos a tiempo</span>
        <span className="k-v">{m.cursos.pct == null ? "—" : `${m.cursos.pct}%`}</span>
        <span className="k-s">
          {m.cursos.aTiempo} de {m.cursos.exigibles} · {TEXTO_NIVEL[m.cursos.nivel].toLowerCase()} (meta {META_CUMPLIMIENTO}%)
        </span>
      </div>
      <div className="kpi" data-variante="cian">
        <span className="k-l">Días D → fin de inducción</span>
        <span className="k-v">{ind.promedioDias == null ? "—" : fmtDecimal(ind.promedioDias)}</span>
        <span className="k-s">
          promedio de {ind.terminados} técnicos · {ind.dentroDeMeta} dentro de D+{ind.meta}
        </span>
      </div>
      <div className="kpi">
        <span className="k-l">Reprogramaciones</span>
        <span className="k-v">{m.reprogramaciones}</span>
        <span className="k-s">
          {m.ausencias} {m.ausencias === 1 ? "ausencia" : "ausencias"} · {m.reprobaciones} {m.reprobaciones === 1 ? "reprobación" : "reprobaciones"}
        </span>
      </div>
      <div className="kpi">
        <span className="k-l">Asistencia</span>
        <span className="k-v">{a.pct == null ? "—" : `${a.pct}%`}</span>
        <span className="k-s">
          {a.presentes} de {a.registradas} registrados
          {a.sinRegistrar ? ` · ${a.sinRegistrar} sin registrar` : ""}
        </span>
      </div>
    </div>
  );
}

function BarrasCursos({ m }: { m: MetricasCapacitacion }) {
  return (
    <div className="bars">
      <span className="h">Curso</span>
      <span className="h">A tiempo</span>
      <span className="h r">%</span>
      <span className="h r">Vencidas</span>
      <span className="h r hide-s">Bloq.</span>
      {m.porCurso.map((c) => {
        const tip =
          `${c.nombre}\n${c.aTiempo} de ${c.exigibles} a tiempo` +
          `\n${c.tarde} cerrados tarde · ${c.vencidas} vencidos` +
          (c.bloqueadas ? `\n${c.bloqueadas} bloqueados por otra área (no cuentan)` : "") +
          `\n${TEXTO_NIVEL[c.nivel]}`;
        return (
          <Fragment key={c.cursoId}>
            <EtiquetaCurso cursoId={c.cursoId} />
            <div className="track" data-tip={tip} role="img" aria-label={`${c.nombre}: ${c.pct ?? "sin datos"}% a tiempo, ${TEXTO_NIVEL[c.nivel]}`}>
              <div className="fill" data-nivel={c.nivel === "neutral" ? "none" : c.nivel} style={{ width: `${c.pct ?? 0}%` }} />
              <span className="goal" style={{ left: `${META_CUMPLIMIENTO}%` }} />
            </div>
            <span className={["r num", c.nivel === "crit" ? "crit-t" : c.nivel === "warn" ? "warn-t" : ""].join(" ")}>
              {c.pct == null ? "—" : `${c.pct}%`}
            </span>
            <span className={`r num ${c.vencidas ? "crit-t" : ""}`}>{c.vencidas}</span>
            <span className="r num sub hide-s">{c.bloqueadas ? <Link to="/capacitacion/bloqueos">{c.bloqueadas}</Link> : "0"}</span>
          </Fragment>
        );
      })}
    </div>
  );
}

/** Histograma de días hábiles D → fin de inducción, con la meta como línea de referencia. */
function Histograma({ dist, meta }: { dist: { dias: number; n: number }[]; meta: number }) {
  if (!dist.length) return <div className="empty">Aún nadie termina la inducción.</div>;
  const W = 420;
  const H = 200;
  const L = 30;
  const R = 12;
  const T = 18;
  const B = 36;
  const min = Math.min(dist[0].dias, meta);
  const max = Math.max(dist[dist.length - 1].dias, meta);
  const cols: { dias: number; n: number }[] = [];
  for (let d = min; d <= max; d++) cols.push({ dias: d, n: dist.find((x) => x.dias === d)?.n ?? 0 });
  const nMax = Math.max(...cols.map((c) => c.n));
  const yMax = Math.max(4, Math.ceil(nMax / 2) * 2);
  const bw = Math.min(72, (W - L - R) / cols.length);
  const x0 = L + (W - L - R - bw * cols.length) / 2;
  const y = (v: number) => T + (H - T - B) * (1 - v / yMax);
  const xMeta = x0 + bw * (meta - min + 1);
  const marcas = [0, yMax / 2, yMax];
  const total = dist.reduce((s, x) => s + x.n, 0);
  const dentro = dist.filter((x) => x.dias <= meta).reduce((s, x) => s + x.n, 0);

  return (
    <figure className={css.figura}>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby="hist-desc">
        <desc id="hist-desc">
          {`Técnicos según días hábiles desde el Día D hasta terminar la inducción. ${dentro} de ${total} dentro de la meta D+${meta}. ` +
            cols.map((c) => `D+${c.dias}: ${c.n}`).join(", ")}
        </desc>
        {marcas.map((v) => (
          <g key={v}>
            <line className="grid" x1={L} x2={W - R} y1={y(v)} y2={y(v)} />
            <text x={L - 8} y={y(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {cols.map((c, i) => {
          const x = x0 + bw * i + 6;
          const w = Math.max(4, bw - 12);
          const fuera = c.dias > meta;
          return (
            <g key={c.dias} data-tip={`D+${c.dias}: ${c.n} ${c.n === 1 ? "técnico" : "técnicos"}${fuera ? " (sobre la meta)" : ""}`}>
              <rect x={x0 + bw * i} y={T} width={bw} height={H - T - B} fill="transparent" />
              {c.n ? (
                <path
                  d={`M${x},${y(0)} V${y(c.n) + 4} q0,-4 4,-4 h${w - 8} q4,0 4,4 V${y(0)} Z`}
                  className={fuera ? css.barraFuera : css.barra}
                />
              ) : null}
              {c.n ? (
                <text x={x + w / 2} y={y(c.n) - 5} textAnchor="middle" className="lbl">
                  {c.n}
                </text>
              ) : null}
              <text x={x + w / 2} y={H - B + 16} textAnchor="middle">
                D+{c.dias}
              </text>
            </g>
          );
        })}
        <line className="ref" x1={xMeta} x2={xMeta} y1={T - 6} y2={H - B} />
        <text x={xMeta + 4} y={T - 6} className={css.textoMeta}>
          Meta D+{meta}
        </text>
      </svg>
      <figcaption className={css.leyenda}>
        <span className={css.lDentro}>Dentro de la meta: {dentro}</span>
        <span className={css.lFuera}>Sobre la meta: {total - dentro}</span>
      </figcaption>
    </figure>
  );
}

/** Barra apilada de asistencia: presentes, ausentes y sin registrar. */
function Asistencia({ m }: { m: MetricasCapacitacion }) {
  const a = m.asistencia;
  const total = a.presentes + a.ausentes + a.sinRegistrar;
  if (!total) return <div className="empty">Aún no hay sesiones realizadas.</div>;
  const partes = [
    { id: "presentes", texto: "Presentes", n: a.presentes, clase: css.sPresentes },
    { id: "ausentes", texto: "Ausentes", n: a.ausentes, clase: css.sAusentes },
    { id: "sin", texto: "Sin registrar", n: a.sinRegistrar, clase: css.sSin },
  ];
  return (
    <div className={css.asistencia}>
      <div className={css.apilada} role="img" aria-label={partes.map((p) => `${p.texto}: ${p.n}`).join(", ")}>
        {partes
          .filter((p) => p.n)
          .map((p) => (
            <div key={p.id} className={p.clase} style={{ flexGrow: p.n }} data-tip={`${p.texto}: ${p.n} de ${total}`} />
          ))}
      </div>
      <ul className={css.leyendaAsist}>
        {partes.map((p) => (
          <li key={p.id}>
            <i className={p.clase} aria-hidden="true" />
            <span>{p.texto}</span>
            <b className="num">{p.n}</b>
            <span className="sub">{Math.round((p.n / total) * 100)}%</span>
          </li>
        ))}
      </ul>
      <p className="sub">
        Presentes incluye aprobados, reprobados y “asistió”. Los sin registrar se completan en el detalle de cada sesión (
        <Link to="/capacitacion/agenda">Agenda</Link>).
      </p>
    </div>
  );
}

function TablaIncidencias({ m }: { m: MetricasCapacitacion }) {
  return (
    <div className={css.tablaWrap}>
      <table className={css.tabla}>
        <thead>
          <tr>
            <th scope="col">Curso</th>
            <th scope="col" className="r">
              Exigibles
            </th>
            <th scope="col" className="r">
              Tarde
            </th>
            <th scope="col" className="r">
              Reprog.
            </th>
            <th scope="col" className="r">
              Ausen.
            </th>
            <th scope="col" className="r">
              Reprob.
            </th>
          </tr>
        </thead>
        <tbody>
          {m.porCurso.map((c) => (
            <tr key={c.cursoId} style={{ ["--curso" as string]: COLOR_CURSO[c.cursoId] }}>
              <th scope="row">
                <EtiquetaCurso cursoId={c.cursoId} />
              </th>
              <td className="r num">{c.exigibles}</td>
              <td className="r num">{c.tarde}</td>
              <td className="r num">{c.reprogramaciones}</td>
              <td className="r num">{c.ausencias}</td>
              <td className="r num">{c.reprobaciones}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            <td className="r num">{m.cursos.exigibles}</td>
            <td className="r num">{m.porCurso.reduce((s, c) => s + c.tarde, 0)}</td>
            <td className="r num">{m.reprogramaciones}</td>
            <td className="r num">{m.ausencias}</td>
            <td className="r num">{m.reprobaciones}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
