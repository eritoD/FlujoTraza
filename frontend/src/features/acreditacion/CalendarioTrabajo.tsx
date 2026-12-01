import { useMemo, useState } from "react";
import { Boton } from "@/components/Boton";
import { Chip } from "@/components/Chip";
import type { CasoAcreditacion, VentanaFolio } from "@/domain/acreditacion";
import { fmtLargo } from "@/domain/fechas";
import type { Ingreso } from "@/domain/types";
import {
  agendaDeAccion, construirHitos, esAccionable, etiquetaCorta, mesVecino, porUrgencia, semanasDelMes, textoPlazo, TIPOS_HITO,
  type Hito, type TipoHito,
} from "./calendario";
import { claveMandante } from "./modelo";
import css from "./acreditacion.module.css";

const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const MAX_POR_DIA = 3;

const tituloMes = (mes: string) => {
  const t = new Date(`${mes}-01T12:00:00`).toLocaleDateString("es-CL", { month: "long", year: "numeric" });
  return t.charAt(0).toUpperCase() + t.slice(1);
};

interface Props {
  casos: CasoAcreditacion[];
  ventanas: VentanaFolio[];
  ingresos: Ingreso[];
  mandantes: string[];
  hoy: string;
  feriados: string[];
  onAbrirCaso: (casoId: string) => void;
}

/** Calendario de trabajo: todos los plazos de Acreditación en una vista, para actuar antes de que venzan. */
export function CalendarioTrabajo({ casos, ventanas, ingresos, mandantes, hoy, feriados, onAbrirCaso }: Props) {
  const [mes, setMes] = useState(hoy.slice(0, 7));
  const [dia, setDia] = useState("");
  const [mandante, setMandante] = useState("");
  const [ocultos, setOcultos] = useState<Set<TipoHito>>(new Set());

  const todos = useMemo(() => construirHitos(casos, ventanas, ingresos, hoy, feriados), [casos, ventanas, ingresos, hoy, feriados]);
  const hitos = useMemo(
    () => todos.filter((h) => !ocultos.has(h.tipo) && (!mandante || !h.mandante || claveMandante(h.mandante) === mandante)),
    [todos, ocultos, mandante],
  );
  const porDia = useMemo(() => {
    const m = new Map<string, Hito[]>();
    for (const h of hitos) m.set(h.fecha, [...(m.get(h.fecha) ?? []), h]);
    for (const lista of m.values()) lista.sort(porUrgencia);
    return m;
  }, [hitos]);
  const colorMandante = useMemo(() => new Map(mandantes.map((m, i) => [claveMandante(m), i % 5])), [mandantes]);
  const ventanasVisibles = ventanas.filter((v) => !mandante || claveMandante(v.mandante) === mandante);
  const semanas = semanasDelMes(mes, feriados);
  const agenda = dia ? [] : agendaDeAccion(hitos, hoy);
  const delDia = dia ? [...(porDia.get(dia) ?? [])] : [];
  const urgentes = hitos.filter((h) => esAccionable(h) && h.fecha >= hoy && h.dias <= 2).length;
  const vencidos = hitos.filter((h) => esAccionable(h) && h.fecha < hoy).length;

  const alternarTipo = (t: TipoHito) => setOcultos((prev) => {
    const n = new Set(prev);
    if (n.has(t)) n.delete(t); else n.add(t);
    return n;
  });
  const abrir = (h: Hito) => { if (h.casoId) onAbrirCaso(h.casoId); else setDia(h.fecha); };

  return (
    <div className={css.calendario}>
      <section className={css.cal} aria-label="Calendario de plazos">
        <header className={css.calBarra}>
          <div className={css.calNav}>
            <Boton pequeno aria-label="Mes anterior" onClick={() => setMes(mesVecino(mes, -1))}>‹</Boton>
            <h2>{tituloMes(mes)}</h2>
            <Boton pequeno aria-label="Mes siguiente" onClick={() => setMes(mesVecino(mes, 1))}>›</Boton>
            <Boton pequeno onClick={() => { setMes(hoy.slice(0, 7)); setDia(""); }}>Hoy</Boton>
          </div>
          <label className={css.calFiltro}>
            <span>Mandante</span>
            <select value={mandante} onChange={(e) => setMandante(e.target.value)}>
              <option value="">Todos</option>
              {mandantes.map((m) => <option key={m} value={claveMandante(m)}>{m}</option>)}
            </select>
          </label>
        </header>

        <div className={css.leyenda} role="group" aria-label="Tipos de plazo">
          {TIPOS_HITO.map((t) => (
            <button
              key={t.id} type="button" className={css.leyendaItem} data-tipo={t.id} aria-pressed={!ocultos.has(t.id)}
              title={t.ayuda} onClick={() => alternarTipo(t.id)}
            >
              <span className={css.leyendaPunto} />{t.nombre}
            </button>
          ))}
        </div>

        <div className={css.rejilla} role="grid" aria-label={tituloMes(mes)}>
          <div className={css.rejillaCabecera} role="row">
            {DIAS.map((d) => <span key={d} role="columnheader">{d}</span>)}
          </div>
          {semanas.map((semana) => (
            <div key={semana[0].fecha} className={css.semana} role="row">
              {semana.map((d) => {
                const lista = porDia.get(d.fecha) ?? [];
                const abiertas = ventanasVisibles.filter((v) => v.apertura <= d.fecha && d.fecha <= v.cierre);
                return (
                  <div
                    key={d.fecha} role="gridcell" className={css.celda} data-fuera={!d.delMes || undefined} data-inhabil={!d.habil || undefined}
                    data-hoy={d.fecha === hoy || undefined} data-sel={d.fecha === dia || undefined}
                    onClick={() => setDia(d.fecha === dia ? "" : d.fecha)}
                  >
                    <button
                      type="button" className={css.numero} aria-label={fmtLargo(d.fecha)} aria-pressed={d.fecha === dia}
                      onClick={(e) => { e.stopPropagation(); setDia(d.fecha === dia ? "" : d.fecha); }}
                    >{Number(d.fecha.slice(8))}</button>
                    <ul className={css.hitos}>
                      {lista.slice(0, MAX_POR_DIA).map((h) => (
                        <li key={h.id}>
                          <button
                            type="button" className={css.hito} data-tipo={h.tipo} data-nivel={esAccionable(h) ? h.nivel : "neutral"}
                            data-tentativa={h.tentativa || undefined} title={`${h.titulo}${h.detalle ? ` — ${h.detalle}` : ""}`}
                            onClick={(e) => { e.stopPropagation(); abrir(h); }}
                          >{etiquetaCorta(h)}</button>
                        </li>
                      ))}
                      {lista.length > MAX_POR_DIA && (
                        <li><span className={css.mas}>+{lista.length - MAX_POR_DIA} más</span></li>
                      )}
                    </ul>
                    {abiertas.length > 0 && (
                      <span className={css.franjas} aria-hidden="true">
                        {abiertas.slice(0, 3).map((v) => (
                          <span key={v.id} className={css.franja} data-color={colorMandante.get(claveMandante(v.mandante)) ?? 0} title={`Folio ${v.mandante} abierto`} />
                        ))}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <p className={css.pie}>
          Las franjas de color al pie de cada día marcan los folios abiertos de cada mandante. Los plazos con borde punteado dependen de una fecha de ingreso tentativa.
        </p>
      </section>

      <aside className={css.agenda} aria-label="Agenda de acción">
        <header className={css.agendaTitulo}>
          <h2>{dia ? fmtLargo(dia) : "Qué hacer ahora"}</h2>
          {dia
            ? <Boton pequeno onClick={() => setDia("")}>Ver agenda</Boton>
            : (
              <span className={css.agendaResumen}>
                {vencidos > 0 && <Chip nivel="crit">{vencidos} vencido{vencidos === 1 ? "" : "s"}</Chip>}
                {urgentes > 0 && <Chip nivel="warn">{urgentes} en 2 días</Chip>}
              </span>
            )}
        </header>

        {dia ? (
          delDia.length ? <ListaHitos hitos={delDia} hoy={hoy} onAbrir={abrir} /> : <p className="sub">No hay plazos este día.</p>
        ) : agenda.length ? (
          agenda.map((g) => (
            <section key={g.id} className={css.agendaGrupo} data-grupo={g.id}>
              <h3>{g.titulo} <span>{g.hitos.length}</span></h3>
              <ListaHitos hitos={g.hitos} hoy={hoy} onAbrir={abrir} />
            </section>
          ))
        ) : <p className="sub">No hay plazos pendientes en los próximos 30 días.</p>}
      </aside>
    </div>
  );
}

function ListaHitos({ hitos, hoy, onAbrir }: { hitos: Hito[]; hoy: string; onAbrir: (h: Hito) => void }) {
  return (
    <ul className={css.agendaLista}>
      {hitos.map((h) => (
        <li key={h.id}>
          <button type="button" className={css.agendaItem} data-tipo={h.tipo} onClick={() => onAbrir(h)}>
            <span className={css.agendaBarra} />
            <span className={css.agendaTexto}>
              <strong>{h.titulo}</strong>
              {h.detalle && <span>{h.detalle}</span>}
            </span>
            {esAccionable(h) && <Chip nivel={h.nivel}>{h.fecha === hoy ? "Hoy" : textoPlazo(h.dias)}</Chip>}
          </button>
        </li>
      ))}
    </ul>
  );
}
