/**
 * /capacitacion/bloqueos — quién no puede hacer el CAEM práctico y por qué (falta EPP → Logística,
 * falta CAEM online → Capacitación), del más urgente al menos urgente. La solicitud de EPP se abre en
 * modo lectura (/jefatura/solicitudes/:id): Capacitación no opera la bodega.
 */
import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Boton } from "@/components/Boton";
import { Campo } from "@/components/Campo";
import { Chip } from "@/components/Chip";
import { EstadoCarga } from "@/components/EstadoCarga";
import { Panel } from "@/components/Panel";
import { asistenciaVigente, bloqueosCaemPractico, type BloqueoCaem, type CausaBloqueoCaem } from "@/domain/capacitacion";
import { AREA_POR_ID, ETIQUETA_ESTADO_TAREA } from "@/domain/constantes";
import { fmt, fmtCorto } from "@/domain/fechas";
import type { Contexto, SesionCurso } from "@/domain/types";
import { useContexto, useIngresos, useSesiones } from "@/services/queries";
import { textoDiasPara } from "./apoyo";
import css from "./bloqueos.module.css";
import comun from "./comun.module.css";

type FiltroArea = "" | "logistica" | "capacitacion";

export default function BloqueosPage() {
  const [params, setParams] = useSearchParams();
  const contexto = useContexto();
  const ingresosQ = useIngresos();
  const sesionesQ = useSesiones();
  const ctx = contexto.data;

  const bloqueos = useMemo(
    () => (ctx && ingresosQ.data ? bloqueosCaemPractico(ingresosQ.data, ctx.hoy, ctx.feriados) : []),
    [ctx, ingresosQ.data],
  );

  const area = (["logistica", "capacitacion"].includes(params.get("area") ?? "") ? params.get("area") : "") as FiltroArea;
  const grupoId = params.get("grupo") ?? "";

  const error = contexto.error ?? ingresosQ.error;
  if (error) return <EstadoCarga error={error} onReintentar={() => void Promise.all([contexto.refetch(), ingresosQ.refetch()])} />;
  if (!ctx || !ingresosQ.data) return <EstadoCarga texto="Cargando bloqueos…" />;

  const filtrados = bloqueos.filter((b) => (!area || b.causas.some((c) => c.areaId === area)) && (!grupoId || b.grupoId === grupoId));
  const criticos = bloqueos.filter((b) => b.nivel === "crit").length;
  const porEpp = bloqueos.filter((b) => b.causas.some((c) => c.tareaDefId === "epp")).length;
  const porCaemOn = bloqueos.filter((b) => b.causas.some((c) => c.tareaDefId === "caemOn")).length;
  const grupos = [...new Set(bloqueos.map((b) => b.grupoId))]
    .map((id) => ctx.grupos.find((g) => g.id === id) ?? { id, nombre: id, diaD: "" })
    .sort((a, b) => a.diaD.localeCompare(b.diaD));

  const cambiar = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v);
    else p.delete(k);
    setParams(p, { replace: true });
  };

  return (
    <section className="view">
      <div className={css.cabecera}>
        <h1>Bloqueos del CAEM práctico</h1>
        <p>
          El CAEM práctico exige el <b>EPP entregado</b> (Logística) y el <b>CAEM online aprobado</b> (Capacitación). Estos técnicos aún no
          pueden hacerlo; los más urgentes van primero.
        </p>
      </div>

      <div className={`kpis ${comun.kpis4}`}>
        <div className="kpi" data-variante="rosa">
          <span className="k-l">Técnicos bloqueados</span>
          <span className="k-v">{bloqueos.length}</span>
          <span className="k-s">no pueden rendir el CAEM práctico</span>
        </div>
        <div className={criticos ? "kpi alert" : "kpi"}>
          <span className="k-l">Urgentes</span>
          <span className="k-v">{criticos}</span>
          <span className="k-s">CAEM práctico hoy, mañana o atrasado</span>
        </div>
        <div className="kpi">
          <span className="k-l">Esperan EPP</span>
          <span className="k-v">{porEpp}</span>
          <span className="k-s">responsable: Logística</span>
        </div>
        <div className="kpi">
          <span className="k-l">Esperan CAEM online</span>
          <span className="k-v">{porCaemOn}</span>
          <span className="k-s">responsable: Capacitación</span>
        </div>
      </div>

      <Panel
        titulo="Técnicos bloqueados"
        bajada="Días hábiles a la fecha de corte. El atraso es el de la tarea que bloquea."
        conCuerpo={false}
      >
        <div className={`filters ${css.filtros}`}>
          <Campo etiqueta="Área responsable" htmlFor="bl-area">
            <select id="bl-area" value={area} onChange={(e) => cambiar("area", e.target.value)}>
              <option value="">Todas</option>
              <option value="logistica">Logística (EPP)</option>
              <option value="capacitacion">Capacitación (CAEM online)</option>
            </select>
          </Campo>
          <Campo etiqueta="Grupo de ingreso" htmlFor="bl-grupo">
            <select id="bl-grupo" value={grupoId} onChange={(e) => cambiar("grupo", e.target.value)}>
              <option value="">Todos los grupos</option>
              {grupos.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nombre}
                </option>
              ))}
            </select>
          </Campo>
          {area || grupoId ? (
            <Boton variante="link" className={css.limpiar} onClick={() => setParams(new URLSearchParams(), { replace: true })}>
              Limpiar filtros
            </Boton>
          ) : null}
        </div>
        {filtrados.length ? (
          <div className={css.tablaWrap}>
            <table className={css.tabla}>
              <caption className={css.oculto}>Técnicos bloqueados para el CAEM práctico, del más urgente al menos urgente</caption>
              <thead>
                <tr>
                  <th scope="col">Técnico</th>
                  <th scope="col">CAEM práctico</th>
                  <th scope="col">Causa</th>
                  <th scope="col">Área responsable</th>
                  <th scope="col" className="r">
                    Atraso
                  </th>
                  <th scope="col">
                    <span className={css.oculto}>Acción</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map((b) => (
                  <FilaBloqueo key={b.ingresoId} b={b} ctx={ctx} sesiones={sesionesQ.data ?? []} />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">
            {bloqueos.length ? "Ningún bloqueo con estos filtros." : "Nadie está bloqueado: todos tienen EPP y CAEM online a tiempo."}
          </div>
        )}
      </Panel>
    </section>
  );
}

function FilaBloqueo({ b, ctx, sesiones }: { b: BloqueoCaem; ctx: Contexto; sesiones: readonly SesionCurso[] }) {
  const grupo = ctx.grupos.find((g) => g.id === b.grupoId)?.nombre ?? b.grupoId;
  const proyecto = ctx.proyectos.find((p) => p.id === b.proyectoId)?.nombre ?? b.proyectoId;
  const sesionCaem = asistenciaVigente(sesiones, b.ingresoId, "caemPr")?.sesion;
  const sesionOnline = asistenciaVigente(sesiones, b.ingresoId, "caemOn")?.sesion;
  const atraso = Math.max(0, ...b.causas.map((c) => c.atraso));
  const urgencia = b.diasParaCaem < 0 ? `Atrasado ${-b.diasParaCaem} d` : b.diasParaCaem === 0 ? "Hoy" : b.diasParaCaem === 1 ? "Mañana" : `En ${b.diasParaCaem} días`;
  const solicitud = b.causas.find((c) => c.tareaDefId === "epp")?.solicitudId;

  return (
    <tr>
      <td>
        <b className={css.nombre}>{b.tecnico}</b>
        <span className="sub">
          {proyecto} · {grupo}
        </span>
      </td>
      <td data-etiqueta="CAEM práctico">
        <span className={css.fechaCaem}>
          <Chip nivel={b.nivel === "ok" ? "neutral" : b.nivel} aria-label={`Urgencia: ${textoDiasPara(b.diasParaCaem)}`}>
            {urgencia}
          </Chip>
        </span>
        <span className="sub">
          {sesionCaem ? (
            <Link to={`/capacitacion/sesiones/${encodeURIComponent(sesionCaem.id)}`}>Sesión del {fmtCorto(sesionCaem.fecha)}</Link>
          ) : (
            <>Plazo {fmtCorto(b.plazoCaem)} · sin sesión vigente</>
          )}
        </span>
      </td>
      <td data-etiqueta="Causa">
        <ul className={css.causas}>
          {b.causas.map((c) => (
            <li key={c.tareaDefId}>
              <Causa c={c} />
            </li>
          ))}
        </ul>
      </td>
      <td data-etiqueta="Área responsable">
        <ul className={css.causas}>
          {b.causas.map((c) => (
            <li key={c.tareaDefId}>{AREA_POR_ID[c.areaId].nombre}</li>
          ))}
        </ul>
      </td>
      <td data-etiqueta="Atraso" className={`r num ${atraso ? "crit-t" : ""}`}>
        {atraso ? `${atraso} ${atraso === 1 ? "día" : "días"}` : "En plazo"}
      </td>
      <td className={css.cAccion}>
        <div className={css.acciones}>
          {solicitud ? (
            <Link className="btn sm" to={`/jefatura/solicitudes/${solicitud}`}>
              Ver solicitud de EPP
            </Link>
          ) : null}
          {b.causas.some((c) => c.tareaDefId === "caemOn") && sesionOnline ? (
            <Link className="btn sm" to={`/capacitacion/sesiones/${encodeURIComponent(sesionOnline.id)}`}>
              Ver CAEM online
            </Link>
          ) : null}
          {sesionCaem && b.nivel === "crit" ? (
            <Link className="btn sm" to={`/capacitacion/sesiones/${encodeURIComponent(sesionCaem.id)}`}>
              Reprogramar CAEM práctico
            </Link>
          ) : null}
        </div>
      </td>
    </tr>
  );
}

function Causa({ c }: { c: CausaBloqueoCaem }) {
  const nombre = c.tareaDefId === "epp" ? "Falta EPP" : "Falta CAEM online";
  return (
    <span>
      <b className={c.estado === "vencida" ? "crit-t" : c.estado === "porvencer" ? "warn-t" : undefined}>{nombre}</b>
      <span className="sub">
        {" "}
        · {ETIQUETA_ESTADO_TAREA[c.estado].toLowerCase()} · plazo {fmt(c.plazo)}
      </span>
    </span>
  );
}
