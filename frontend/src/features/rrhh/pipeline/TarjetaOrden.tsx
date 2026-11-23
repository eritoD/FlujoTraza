/** Tarjeta de una orden en el tablero: quién, cuándo es su Día D y qué le falta a RRHH. */
import { Link } from "react-router-dom";
import { BarraAvance } from "@/components/BarraAvance";
import { Chip } from "@/components/Chip";
import { META_ANTICIPACION_PREAVISO, TAREAS } from "@/domain/constantes";
import { diasHabiles, fmt, fmtCorto } from "@/domain/fechas";
import { anticipacionPreaviso, camposFaltantes, etapaRrhh } from "@/domain/rrhh";
import type { Contexto, Ingreso, Nivel } from "@/domain/types";
import { nombreProyecto } from "../comun/apoyo";
import { useFiltrosRrhh } from "../comun/useFiltrosRrhh";
import { textoCampos } from "../logica";
import css from "./pipeline.module.css";

const PREVIAS = TAREAS.filter((d) => d.offset <= 0);

function cuandoDiaD(hoy: string, diaD: string, feriados: readonly string[]): string {
  const n = diasHabiles(hoy, diaD, feriados);
  if (n === 0) return "hoy";
  if (n < 0) return `hace ${-n} d háb.`;
  return `en ${n} d háb.`;
}

export function nivelAnticipacion(dias: number): Nivel {
  return dias >= META_ANTICIPACION_PREAVISO ? "ok" : dias >= 2 ? "warn" : "crit";
}

export function TarjetaOrden({ ingreso: i, contexto: ctx }: { ingreso: Ingreso; contexto: Contexto }) {
  const { hrefTecnico } = useFiltrosRrhh();
  const etapa = etapaRrhh(i);
  const faltan = camposFaltantes(i.tecnico);
  const antic = anticipacionPreaviso(i, ctx.feriados);
  const k = i.tareas.contrato;
  const previasCerradas = PREVIAS.filter((d) => i.tareas[d.id].cerradaEl).length;

  let contrato: { nivel: Nivel; texto: string } | null = null;
  if (etapa === "preaviso") {
    if (k.estado === "vencida") contrato = { nivel: "crit", texto: `Contrato vencido +${k.atraso} d` };
    else if (k.estado === "porvencer") contrato = { nivel: "warn", texto: `Firmar contrato antes del ${fmt(k.plazo)}` };
    else contrato = { nivel: "neutral", texto: `Firma de contrato hasta ${fmt(k.plazo)}` };
  }

  return (
    <article className={css.tarjeta} data-alerta={faltan.length || contrato?.nivel === "crit" ? "" : undefined}>
      <div className={css.tarjetaCab}>
        <h3>
          <Link to={hrefTecnico(i.id)} className={css.estirado} aria-label={`Ver detalle de ${i.tecnico.nombre}`}>
            {i.tecnico.nombre}
          </Link>
        </h3>
        <span className={css.diaD} title={`Día D: ${fmt(i.diaD)}`}>
          <b>{fmtCorto(i.diaD)}</b>
          <span>{cuandoDiaD(ctx.hoy, i.diaD, ctx.feriados)}</span>
        </span>
      </div>
      <div className="sub">
        {i.tecnico.cargo} · {nombreProyecto(ctx, i.proyectoId)}
      </div>

      {etapa === "preocupacional" ? (
        <div className="sub">
          Preocupacional {i.tecnico.preocupacional.resultado} desde el {fmt(i.tecnico.preocupacional.fecha)}
        </div>
      ) : null}

      {etapa === "contrato" || etapa === "listo_dia_d" ? (
        <BarraAvance
          avance={(previasCerradas / PREVIAS.length) * 100}
          texto={`${previasCerradas}/${PREVIAS.length} tareas previas al Día D`}
        />
      ) : null}

      <div className={css.chips}>
        {contrato ? <Chip nivel={contrato.nivel}>{contrato.texto}</Chip> : null}
        <Chip nivel={nivelAnticipacion(antic)} title="Días hábiles entre el pre-aviso y el Día D (meta: 3 o más)">
          Pre-aviso {antic} d háb.
        </Chip>
        {i.resumen.nVencidas && etapa !== "preaviso" ? (
          <Chip nivel="crit">
            {i.resumen.nVencidas} {i.resumen.nVencidas === 1 ? "tarea vencida" : "tareas vencidas"}
          </Chip>
        ) : null}
        {faltan.length ? <Chip nivel="warn">Falta: {textoCampos(faltan)}</Chip> : null}
      </div>
    </article>
  );
}
