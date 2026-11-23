/**
 * Bandeja de solicitudes de bodega (ARQUITECTURA.md §10.6).
 * Pestañas Por tomar / Mías / En curso / Entregadas / Todas con contador, filtros de tipo, proyecto, grupo de
 * ingreso y búsqueda, y una tabla ordenada por urgencia o agrupada por grupo de ingreso (Día D).
 * Parámetros de la URL: ver, tipo, proyecto, grupo, q, orden.
 */
import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useSesion } from "@/app/SesionContext";
import { EstadoCarga } from "@/components/EstadoCarga";
import { Vacio } from "@/components/Vacio";
import { fmtCorto, fmtLargo } from "@/domain/fechas";
import { compararUrgencia } from "@/domain/solicitudes";
import type { SolicitudId } from "@/domain/types";
import { useContexto, useSolicitudes, useTomarSolicitud } from "@/services/queries";
import { nombrePersona } from "../solicitud/apoyo";
import { AvisoError } from "../solicitud/AvisoError";
import { useEjecutar } from "../solicitud/useEjecutar";
import { FilaSolicitud } from "./FilaSolicitud";
import { FiltrosBandeja } from "./FiltrosBandeja";
import { Boton } from "@/components/Boton";
import { invalidarTrasMutacion } from "@/services/queries";
import { useQueryClient } from "@tanstack/react-query";
import { agruparPorGrupo, enVista, sePuedeTomar, type SeccionGrupo, leerOrden, leerTipo, leerVer, pasaFiltro, VISTAS, type FiltroBandeja, type Ver } from "./vistas";
import css from "./bandeja.module.css";
import { CentroBodega, type ModoBodega } from "../centro/CentroBodega";

export default function BandejaPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { sesion } = useSesion();
  const contexto = useContexto();
  const solicitudes = useSolicitudes();
  const tomar = useTomarSolicitud();
  const { ejecutar, error, limpiar } = useEjecutar();
  const [tomandoId, setTomandoId] = useState<SolicitudId | null>(null);
  const [tomandoGrupo, setTomandoGrupo] = useState<string | null>(null);
  const qc = useQueryClient();

  const modoParam = params.get("modo");
  const modo: ModoBodega = modoParam === "jornada" || modoParam === "grupos" || modoParam === "tecnicos" || modoParam === "solicitudes" ? modoParam : params.has("ver") ? "solicitudes" : "jornada";
  const ver = leerVer(params.get("ver"));
  const filtro: FiltroBandeja = {
    tipo: leerTipo(params.get("tipo")),
    proyectoId: params.get("proyecto") ?? "",
    grupoId: params.get("grupo") ?? "",
    q: params.get("q") ?? "",
  };
  const orden = leerOrden(params.get("orden"));
  const ctx = contexto.data;
  const personaId = sesion.personaId;

  const filtradas = useMemo(
    () => (solicitudes.data ?? []).filter((s) => pasaFiltro(s, filtro, ctx)),
    [solicitudes.data, filtro.tipo, filtro.proyectoId, filtro.grupoId, filtro.q, ctx],
  );
  const conteo = useMemo(() => {
    const r = {} as Record<Ver, number>;
    for (const v of VISTAS) r[v.id] = filtradas.filter((s) => enVista(s, v.id, personaId)).length;
    return r;
  }, [filtradas, personaId]);
  const visibles = useMemo(
    () => filtradas.filter((s) => enVista(s, ver, personaId)).sort(compararUrgencia),
    [filtradas, ver, personaId],
  );
  const secciones = useMemo(() => (orden === "grupo" ? agruparPorGrupo(visibles, ctx) : null), [orden, visibles, ctx]);

  const cambiarParams = (cambio: Record<string, string>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(cambio)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    setParams(p, { replace: true });
  };

  const hrefVista = (v: Ver) => {
    const p = new URLSearchParams(params);
    if (v === "por-tomar") p.delete("ver");
    else p.set("ver", v);
    const s = p.toString();
    return s ? `?${s}` : "?";
  };

  const abrir = (id: SolicitudId) => navigate(`/logistica/solicitudes/${encodeURIComponent(id)}`);

  const alTomar = async (id: SolicitudId, folio: string) => {
    setTomandoId(id);
    await ejecutar(() => tomar.mutateAsync({ id }), `Tomó ${folio}. Ahora aparece en la pestaña “Mías”.`);
    setTomandoId(null);
  };

  /** Toma, una por una, todas las solicitudes sin tomar de un grupo de ingreso (las visibles con los filtros actuales). */
  const alTomarGrupo = async (sec: SeccionGrupo) => {
    const porTomar = sec.solicitudes.filter(sePuedeTomar);
    if (!porTomar.length) return;
    const nombre = sec.grupo?.nombre ?? (sec.grupoId === "seleccion" ? "Selección de solicitudes" : sec.grupoId);
    const n = porTomar.length;
    setTomandoGrupo(sec.grupoId);
    await ejecutar(
      async () => {
        const fallas: string[] = [];
        for (const s of porTomar) {
          try {
            await tomar.mutateAsync({ id: s.id });
          } catch (e) {
            fallas.push(`${s.folio}: ${e instanceof Error ? e.message : "error inesperado"}`);
          }
        }
        if (fallas.length) {
          void invalidarTrasMutacion(qc);
          throw new Error(
            `${nombre}: tomó ${n - fallas.length} de ${n}. No se pudieron tomar ${fallas.length} — ${fallas.join(" · ")}`,
          );
        }
      },
      `Tomó ${n} ${n === 1 ? "solicitud" : "solicitudes"} de ${nombre}. Ahora aparecen en la pestaña “Mías”.`,
    );
    setTomandoGrupo(null);
  };

  const vista = VISTAS.find((v) => v.id === ver)!;
  const hayFiltros = Boolean(filtro.tipo || filtro.proyectoId || filtro.grupoId || filtro.q);

  const fila = (s: (typeof visibles)[number]) => (
    <FilaSolicitud
      key={s.id}
      s={s}
      contexto={ctx}
      personaId={personaId}
      onAbrir={() => abrir(s.id)}
      onTomar={() => void alTomar(s.id, s.folio)}
      tomando={tomandoId === s.id || tomandoGrupo === s.grupoId}
    />
  );

  return (
    <section className={`view ${css.vista}`}>
      <div className={css.cabecera}>
        <h1>Bodega · Centro de atención</h1>
        <p>
          {ctx ? `Corte: ${fmtLargo(ctx.hoy)} · ` : ""}
          Operando como <b>{nombrePersona(ctx, personaId)}</b>. {modo === "solicitudes" ? (orden === "grupo" ? "Agrupadas por ingreso; las más urgentes primero." : "Las más urgentes van primero.") : "Organiza la preparación y las entregas por grupo o técnico."}
        </p>
      </div>

      <nav className={css.pestanas} aria-label="Formas de atender en Bodega">
        {([ ["jornada", "Mi jornada"], ["grupos", "Por grupo de ingreso"], ["tecnicos", "Por técnico / selección"], ["solicitudes", "Solicitudes"] ] as const).map(([id, texto]) => <Link key={id} to={`?${new URLSearchParams({ ...Object.fromEntries(params), modo: id })}`} aria-current={modo === id ? "page" : undefined}>{texto}</Link>)}
      </nav>
      {modo !== "solicitudes" && <>
        <div className="panel"><div className={css.cuerpo}><FiltrosBandeja filtro={filtro} contexto={ctx} orden={orden} onCambiar={c => cambiarParams({ ...(c.tipo !== undefined ? { tipo: c.tipo } : {}), ...(c.proyectoId !== undefined ? { proyecto: c.proyectoId } : {}), ...(c.grupoId !== undefined ? { grupo: c.grupoId } : {}), ...(c.q !== undefined ? { q: c.q } : {}) })} onOrden={o => cambiarParams({ orden: o })} onLimpiar={() => cambiarParams({ tipo: "", proyecto: "", grupo: "", q: "" })} ocultarOrden busquedaTecnico /><AvisoError mensaje={error} onCerrar={limpiar} /></div></div>
        {solicitudes.isError || contexto.isError ? <EstadoCarga error={solicitudes.error ?? contexto.error} onReintentar={() => { void solicitudes.refetch(); void contexto.refetch(); }} /> : ctx && solicitudes.data ? <CentroBodega modo={modo} contexto={ctx} solicitudes={solicitudes.data.filter(s => pasaFiltro(s, { ...filtro, q: "" }, ctx))} busqueda={filtro.q} onGrupo={id => cambiarParams({ grupo: id, modo: "tecnicos" })} ocupado={tomandoGrupo !== null || tomandoId !== null} onTomarGrupo={lista => void alTomarGrupo({ grupoId: "seleccion", grupo: undefined, solicitudes: lista })} /> : <EstadoCarga texto="Cargando centro de atención…" />}
      </>}
      {modo === "solicitudes" && <div className="panel">
        <nav className={css.pestanas} aria-label="Filtrar solicitudes por etapa">
          {VISTAS.map((v) => (
            <Link key={v.id} to={hrefVista(v.id)} replace aria-current={v.id === ver ? "page" : undefined}>
              {v.texto}
              <span className={css.contador}>{solicitudes.data ? conteo[v.id] : "–"}</span>
            </Link>
          ))}
        </nav>

        <div className={css.cuerpo}>
          <FiltrosBandeja
            filtro={filtro}
            contexto={ctx}
            orden={orden}
            onCambiar={(c) =>
              cambiarParams({
                ...(c.tipo !== undefined ? { tipo: c.tipo } : {}),
                ...(c.proyectoId !== undefined ? { proyecto: c.proyectoId } : {}),
                ...(c.grupoId !== undefined ? { grupo: c.grupoId } : {}),
                ...(c.q !== undefined ? { q: c.q } : {}),
              })
            }
            onOrden={(o) => cambiarParams({ orden: o === "urgencia" ? "" : o })}
            onLimpiar={() => cambiarParams({ tipo: "", proyecto: "", grupo: "", q: "" })}
          />
          <AvisoError mensaje={error} onCerrar={limpiar} />
        </div>

        {solicitudes.isPending || contexto.isPending ? (
          <EstadoCarga texto="Cargando solicitudes…" />
        ) : solicitudes.isError ? (
          <EstadoCarga error={solicitudes.error} onReintentar={() => void solicitudes.refetch()} />
        ) : visibles.length === 0 ? (
          <Vacio>{hayFiltros ? `${vista.vacio.replace(/\.$/, "")} con estos filtros.` : vista.vacio}</Vacio>
        ) : (
          <div className={css.tablaWrap}>
            <table className={css.tabla}>
              <caption className={css.oculto}>
                {vista.texto}: {visibles.length} {visibles.length === 1 ? "solicitud" : "solicitudes"},{" "}
                {orden === "grupo" ? "agrupadas por grupo de ingreso" : "ordenadas por urgencia"}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Plazo</th>
                  <th scope="col">Qué se pide</th>
                  <th scope="col">Quién la pide</th>
                  <th scope="col">Etapa</th>
                  <th scope="col" className={css.cAccion}>
                    <span className={css.oculto}>Acción</span>
                  </th>
                </tr>
              </thead>
              {secciones ? (
                secciones.map((sec) => {
                  const porTomar = sec.solicitudes.filter(sePuedeTomar).length;
                  const ocupado = tomandoGrupo === sec.grupoId;
                  return (
                    <tbody key={sec.grupoId}>
                      <tr className={css.filaGrupo}>
                        <th scope="colgroup" colSpan={5}>
                          <div className={css.grupoCab}>
                            <span className={css.grupoNombre}>{sec.grupo?.nombre ?? sec.grupoId}</span>
                            {sec.grupo ? <span className={css.grupoDetalle}>Día D {fmtCorto(sec.grupo.diaD)}</span> : null}
                            <span className={css.contador}>{sec.solicitudes.length}</span>
                            {porTomar > 0 ? (
                              <Boton
                                variante="primario"
                                pequeno
                                className={css.tomarGrupo}
                                disabled={tomandoGrupo !== null || tomandoId !== null}
                                onClick={() => void alTomarGrupo(sec)}
                              >
                                {ocupado
                                  ? "Tomando…"
                                  : `Tomar ${porTomar === sec.solicitudes.length && porTomar > 1 ? "todas" : porTomar} del grupo`}
                              </Boton>
                            ) : null}
                          </div>
                        </th>
                      </tr>
                      {sec.solicitudes.map(fila)}
                    </tbody>
                  );
                })
              ) : (
                <tbody>{visibles.map(fila)}</tbody>
              )}
            </table>
          </div>
        )}
      </div>}
    </section>
  );
}
