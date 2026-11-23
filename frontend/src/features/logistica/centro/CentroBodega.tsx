import { useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { Boton } from "@/components/Boton";
import { EstadoCarga } from "@/components/EstadoCarga";
import { diasHabiles, fmt, fmtDecimal } from "@/domain/fechas";
import type { Contexto, Solicitud, TipoSolicitud } from "@/domain/types";
import { useIngresos, useSesiones } from "@/services/queries";
import { nombrePersona, textoEspera } from "../solicitud/apoyo";
import { ESTADOS, TEXTO_ESTADO, accionFrente, filasTecnicos, momentoCurso, tiemposReales, type EstadoMapa, type FilaTecnico, type Frente } from "./modelo";
import css from "./centro.module.css";

export type ModoBodega = "jornada" | "grupos" | "tecnicos" | "solicitudes";
const TIPOS: TipoSolicitud[] = ["epp", "herramientas", "suite"];
const NOMBRES = { epp: "EPP", herramientas: "Materiales", suite: "Traza Suite" };
interface Props {
  modo: ModoBodega;
  solicitudes: Solicitud[];
  contexto: Contexto;
  busqueda: string;
  onGrupo: (id: string) => void;
  onTomarGrupo: (solicitudes: Solicitud[]) => void;
  ocupado: boolean;
}
export function CentroBodega({ modo, solicitudes, contexto: ctx, busqueda, onGrupo, onTomarGrupo, ocupado }: Props) {
  const location = useLocation();
  const ingresos = useIngresos();
  const sesiones = useSesiones();
  const [estado, setEstado] = useState<EstadoMapa | "">("");
  // La selección viaja en la URL para conservarla al abrir una solicitud y volver.
  const [params, setParams] = useSearchParams();
  const seleccion = (params.get("seleccion") ?? "").split(",").filter(Boolean);
  const soloSeleccion = params.get("soloSeleccion") === "1";
  const actualizarSeleccion = (ids: string[], solo = soloSeleccion) => {
    const p = new URLSearchParams(params);
    if (ids.length) p.set("seleccion", ids.join(",")); else p.delete("seleccion");
    if (solo) p.set("soloSeleccion", "1"); else p.delete("soloSeleccion");
    setParams(p, { replace: true });
  };
  const filas = useMemo(() => filasTecnicos(ingresos.data ?? [], solicitudes).filter(f => !busqueda.trim() || [f.ingreso.tecnico.nombre, f.ingreso.tecnico.rut].some(t => t.toLocaleLowerCase("es").includes(busqueda.trim().toLocaleLowerCase("es"))))
    , [ingresos.data, solicitudes, busqueda]);
  if (ingresos.isError || sesiones.isError) return <EstadoCarga error={ingresos.error ?? sesiones.error} onReintentar={() => { void ingresos.refetch(); void sesiones.refetch(); }} />;
  if (!ingresos.data || !sesiones.data) return <EstadoCarga texto="Reuniendo pendientes y agenda de cursos…" />;
  const agenda = sesiones.data;
  const visibles = filas.filter(f => (!estado || Object.values(f.frentes).some(x => x.estado === estado)) && (!soloSeleccion || seleccion.includes(f.ingreso.id)));
  const frentes = filas.flatMap(f => Object.values(f.frentes));
  const acciones = filas.flatMap(f => TIPOS.flatMap(tipo => {
    const accion = accionFrente(f, tipo, agenda, ctx.hoy);
    return accion ? [{ fila: f, frente: f.frentes[tipo]!, accion }] : [];
  })).sort((a, b) => a.frente.solicitud.plazo.fecha.localeCompare(b.frente.solicitud.plazo.fecha));
  const tiempos = tiemposReales(filas, ctx);
  const grupos = [...new Set(filas.map(f => f.ingreso.grupoId))];
  const idsVisibles = new Set(frentes.map(f => f.solicitud.id));
  const sinTomar = solicitudes.filter(s => idsVisibles.has(s.id) && s.estado === "nueva" && !s.responsableId);
  const faltantes = frentes.filter(f => f.linea.items.some(i => i.estado === "faltante"));
  const cambiarSeleccion = (id: string) => actualizarSeleccion(seleccion.includes(id) ? seleccion.filter(x => x !== id) : [...seleccion, id]);
  const nombreGrupo = (id: string) => ctx.grupos.find(g => g.id === id)?.nombre ?? id;

  return <div className={css.centro}>
    <div className={css.resumen}>
      <div><span>Técnicos por atender</span><strong>{filas.filter(f => Object.values(f.frentes).some(x => x.estado !== "entregada")).length}</strong><small>{grupos.length} grupos de ingreso</small></div>
      <div><span>Acciones habilitadas</span><strong>{acciones.length}</strong><small>Preparación, entrega o cuenta Suite</small></div>
      <div><span>Con faltantes</span><strong>{faltantes.length}</strong><small>Entregas que requieren resolver stock</small></div>
      <div><span>Tiempo real promedio</span><strong>{tiempos.promedio === null ? "—" : fmtDecimal(tiempos.promedio)} <em>días hábiles</em></strong><small>{tiempos.cantidad} entregas · desde solicitud hasta cierre</small></div>
    </div>
    <section className={css.panel} aria-label="Mapa de estados de Bodega">
      <div className={css.titulo}><div><h2>Mapa de estados</h2><p>Cada técnico puede avanzar de forma distinta en EPP, materiales y Suite.</p></div><Boton pequeno onClick={() => setEstado("")} aria-pressed={!estado}>Ver todos</Boton></div>
      <div className={css.mapa}>{ESTADOS.map(e => <button key={e} className={`${css.estado} ${css[e]}`} aria-pressed={estado === e} onClick={() => setEstado(estado === e ? "" : e)}><strong>{frentes.filter(f => f.estado === e).length}</strong><span>{TEXTO_ESTADO[e]}</span><small>EPP {frentes.filter(f => f.solicitud.tipo === "epp" && f.estado === e).length} · Materiales {frentes.filter(f => f.solicitud.tipo === "herramientas" && f.estado === e).length} · Suite {frentes.filter(f => f.solicitud.tipo === "suite" && f.estado === e).length}</small></button>)}</div>
      <p className={css.nota}>Los contadores representan atenciones por tipo, no personas únicas. {frentes.filter(f => f.estado !== "entregada" && f.linea.bloqueadaPor.length > 0).length} esperan requisitos para su entrega; la preparación de materiales puede avanzar.</p>
    </section>

    {modo === "jornada" && !estado && <section className={css.panel}>
      <div className={css.titulo}><div><h2>Qué hacer ahora</h2><p>Online → preparar EPP · Presencial → preparar materiales · Cuenta TI lista → crear Suite.</p></div><span>{acciones.length} acciones</span></div>
      {sinTomar.length > 0 && <div className={css.aviso}><span><b>{sinTomar.length} solicitudes sin responsable.</b> Tómalas para organizar la atención. Las solicitudes grupales incluyen a todos sus técnicos.</span><Boton pequeno disabled={ocupado} onClick={() => onTomarGrupo(sinTomar)}>{ocupado ? "Tomando…" : "Tomar pendientes visibles"}</Boton></div>}
      <div className={css.acciones}>{acciones.slice(0, 8).map(({ fila, frente, accion }) => <Link key={frente.linea.id} to={href(frente)} state={{ volverBodega: location.pathname + location.search }} className={css.accion}><span className={css.etiqueta}>{accion}</span><b>{fila.ingreso.tecnico.nombre}</b><small>{nombreGrupo(fila.ingreso.grupoId)} · Plazo {fmt(frente.solicitud.plazo.fecha)}</small><span>{frente.solicitud.responsableId ? nombrePersona(ctx, frente.solicitud.responsableId) : "Sin responsable"} →</span></Link>)}</div>
      {!acciones.length && <p>No hay acciones habilitadas con estos filtros. Revisa los requisitos y las fechas en la matriz.</p>}
      {acciones.length > 8 && <p className={css.nota}>Se muestran las 8 acciones con plazo más próximo. La matriz incluye todos los pendientes.</p>}
    </section>}

    {modo === "grupos" && !estado && <section aria-label="Grupos de ingreso" className={css.grupos}>{grupos.map(id => {
      const propias = filas.filter(f => f.ingreso.grupoId === id);
      const solicitudesGrupo = solicitudes.filter(s => idsVisibles.has(s.id) && s.grupoId === id && s.estado !== "anulada");
      const pendientes = solicitudesGrupo.filter(s => s.estado === "nueva" && !s.responsableId);
      const fs = propias.flatMap(f => Object.values(f.frentes));
      const abiertas = fs.filter(f => f.estado !== "entregada");
      const proxima = [...abiertas].sort((a, b) => a.solicitud.plazo.fecha.localeCompare(b.solicitud.plazo.fecha))[0];
      return <article key={id} className={css.panel}><div className={css.titulo}><div><h2>{nombreGrupo(id)}</h2><p>{propias.length} técnicos · Ingreso {fmt(propias[0].ingreso.diaD)}</p></div></div>
        {TIPOS.map(tipo => { const ts = fs.filter(f => f.solicitud.tipo === tipo); const n = ts.filter(f => f.estado === "entregada").length; return <div key={tipo} className={css.progreso}><span>{NOMBRES[tipo]}</span><progress aria-label={`${NOMBRES[tipo]} completado`} max={ts.length || 1} value={n} /><b>{n}/{ts.length}</b></div>; })}
        <p>{proxima ? `Próximo plazo: ${fmt(proxima.solicitud.plazo.fecha)}` : "Atenciones completadas"} · {fs.filter(f => f.linea.items.some(i => i.estado === "faltante")).length} con faltantes</p>
        <div className={css.botones}><Boton onClick={() => onGrupo(id)}>Atender grupo</Boton>{pendientes.length > 0 && <Boton variante="primario" disabled={ocupado} onClick={() => onTomarGrupo(pendientes)}>Tomar {pendientes.length} solicitudes</Boton>}</div>
      </article>;
    })}</section>}

    <section className={css.panel}>
      <div className={css.titulo}><div><h2>{estado ? TEXTO_ESTADO[estado] : "Atención por técnico"}</h2><p>Abre un estado para preparar, revisar faltantes o registrar la entrega de esa persona.</p></div><span>{visibles.length} técnicos</span></div>
      <div className={css.seleccion}><label><input type="checkbox" checked={visibles.length > 0 && visibles.every(f => seleccion.includes(f.ingreso.id))} onChange={e => actualizarSeleccion(e.target.checked ? [...new Set([...seleccion, ...visibles.map(f => f.ingreso.id)])] : seleccion.filter(id => !visibles.some(f => f.ingreso.id === id)))} /> Seleccionar visibles</label><span>{filas.filter(f => seleccion.includes(f.ingreso.id)).length} seleccionados</span><Boton pequeno aria-pressed={soloSeleccion} onClick={() => actualizarSeleccion(seleccion, !soloSeleccion)}>{soloSeleccion ? "Mostrar todos" : "Atender selección"}</Boton>{seleccion.length > 0 && <Boton pequeno onClick={() => { actualizarSeleccion([], false); }}>Limpiar selección</Boton>}</div>
      <div className={css.tablaWrap}><table className={css.tabla}><caption className={css.sr}>Estados, responsables y tiempos por técnico</caption><thead><tr><th scope="col">Técnico / grupo</th><th scope="col">Cursos</th>{TIPOS.map(t => <th scope="col" key={t}>{NOMBRES[t]}</th>)}<th scope="col">Tiempo transcurrido</th></tr></thead><tbody>{visibles.map(f => <tr key={f.ingreso.id}><td><label className={css.nombre}><input type="checkbox" checked={seleccion.includes(f.ingreso.id)} onChange={() => cambiarSeleccion(f.ingreso.id)} /><b>{f.ingreso.tecnico.nombre}</b></label><small>{nombreGrupo(f.ingreso.grupoId)} · {f.ingreso.tecnico.rut}</small><small>Ropa {f.ingreso.tecnico.tallas.ropa || "Sin talla"} · Calzado {f.ingreso.tecnico.tallas.calzado || "Sin talla"}</small></td><td><span>{momentoCurso(f.ingreso, agenda, ctx.hoy).texto}</span><small>{fmt(momentoCurso(f.ingreso, agenda, ctx.hoy).fecha)}</small></td>{TIPOS.map(tipo => <td key={tipo}><Celda frente={f.frentes[tipo]} ctx={ctx} fila={f} tipo={tipo} sesiones={agenda} /></td>)}<td><Tiempo fila={f} ctx={ctx} /></td></tr>)}</tbody></table></div>
      {!visibles.length && <p className={css.vacio}>No hay técnicos con estos filtros. Cambia el estado, la búsqueda o la selección.</p>}
      <p className={css.nota}>Plazos del prototipo pendientes de validación. No hay fecha comprometida registrada. Los tiempos incluyen las esperas y no representan solo trabajo de Bodega.</p>
    </section>
  </div>;
}
function href(f: Frente) { return `/logistica/solicitudes/${encodeURIComponent(f.solicitud.id)}?tecnico=${encodeURIComponent(f.linea.ingresoId)}`; }
function Celda({ frente: f, ctx, fila, tipo, sesiones }: { frente?: Frente; ctx: Contexto; fila: FilaTecnico; tipo: TipoSolicitud; sesiones: import("@/domain/types").SesionCurso[] }) {
  const location = useLocation();
  if (!f) return <span className={css.nota}>Sin solicitud</span>;
  const faltante = f.linea.items.some(i => i.estado === "faltante");
  return <><Link className={`${css.chip} ${css[f.estado]}`} to={href(f)} state={{ volverBodega: location.pathname + location.search }}>{f.estado === "entregada" && tipo === "suite" ? "Cuenta creada" : TEXTO_ESTADO[f.estado]}</Link><small>{f.estado === "entregada" ? `Cierre ${fmt(f.linea.entregadaEl)}` : `Plazo ${fmt(f.solicitud.plazo.fecha)}`}</small>{f.estado !== "entregada" && f.solicitud.plazo.diasRestantes < 0 && <small className={css.alerta}>{-f.solicitud.plazo.diasRestantes} días hábiles desde el plazo</small>}{faltante && <small className={css.alerta}>Falta stock</small>}{f.linea.bloqueadaPor.length > 0 && <small>{textoEspera(f.linea.bloqueadaPor)} (entrega)</small>}<small>{f.solicitud.responsableId ? nombrePersona(ctx, f.solicitud.responsableId) : "Sin responsable"}</small>{accionFrente(fila, tipo, sesiones, ctx.hoy) && <Link to={href(f)} state={{ volverBodega: location.pathname + location.search }}>{accionFrente(fila, tipo, sesiones, ctx.hoy)} →</Link>}</>;
}
function Tiempo({ fila, ctx }: { fila: FilaTecnico; ctx: Contexto }) {
  const frentes = Object.values(fila.frentes);
  const inicio = frentes.map(f => f.solicitud.creadaEl).sort()[0];
  const completo = frentes.every(f => f.estado === "entregada");
  const fin = completo ? frentes.map(f => f.linea.entregadaEl!).sort().at(-1)! : ctx.hoy;
  return <><b>{Math.max(0, diasHabiles(inicio, fin, ctx.feriados))} días hábiles</b><small>{completo ? "Hasta completar solicitudes" : inicio > ctx.hoy ? "Solicitud prevista" : "Desde la primera solicitud"}</small><small>Inicio {fmt(inicio)}{completo ? ` · Cierre ${fmt(fin)}` : ""}</small></>;
}
