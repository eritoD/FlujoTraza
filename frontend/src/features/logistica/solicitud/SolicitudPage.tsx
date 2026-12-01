import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import { useSesion } from "@/app/SesionContext";
import { Boton } from "@/components/Boton";
import { EstadoCarga } from "@/components/EstadoCarga";
import { Panel } from "@/components/Panel";
import { Vacio } from "@/components/Vacio";
import { fmt } from "@/domain/fechas";
import { lineaHabilitada, textoFrente } from "@/domain/frentes";
import { estaAbierta, puedeLiberar } from "@/domain/solicitudes";
import { ApiError } from "@/services/api";
import {
  useComentarSolicitud, useContexto, useEntregarLineas, useLiberarSolicitud,
  useRegistrarAltaSistema, useRegistrarSolicitudSuite, useSolicitud, useTomarSolicitud,
} from "@/services/queries";
import { AvisoError } from "./AvisoError";
import { EncabezadoSolicitud } from "./EncabezadoSolicitud";
import { Historial } from "./Historial";
import { useEjecutar } from "./useEjecutar";
import css from "./solicitud.module.css";

export default function SolicitudPage({ modo }: { modo: "gestion" | "lectura" }) {
  const { id } = useParams();
  const [params] = useSearchParams();
  const elegido = params.get("tecnico");
  const retorno = useLocation().state?.volverBodega;
  const volverBodega = typeof retorno === "string" && /^\/logistica\/bandeja(?:\?|$)/.test(retorno) ? retorno : "/logistica/bandeja";
  const gestion = modo === "gestion";
  const { sesion } = useSesion();
  const ctx = useContexto().data;
  const consulta = useSolicitud(id);
  const tomar = useTomarSolicitud();
  const liberar = useLiberarSolicitud();
  const registrar = useRegistrarSolicitudSuite();
  const altaSistema = useRegistrarAltaSistema();
  const confirmar = useEntregarLineas();
  const comentar = useComentarSolicitud();
  const { ejecutar, error, limpiar, ocupado } = useEjecutar();
  const d = consulta.data;

  return (
    <section className="view">
      <Link to={gestion ? volverBodega : "/jefatura/resumen"} className={css.volver}>
        {gestion ? "Volver al centro de atención" : "Volver al resumen"}
      </Link>
      {!id || (consulta.error instanceof ApiError && consulta.error.codigo === "no_encontrado") ? (
        <Vacio>No existe la solicitud {id}.</Vacio>
      ) : consulta.isError || !d ? (
        <EstadoCarga error={consulta.error} onReintentar={() => void consulta.refetch()} />
      ) : <>
        <EncabezadoSolicitud d={d} contexto={ctx} personaId={sesion.personaId} modo={modo} />
        <AvisoError mensaje={error} onCerrar={limpiar} />
        {gestion && d.estado === "nueva" && !d.responsableId && <Boton disabled={ocupado}
          onClick={() => void ejecutar(() => tomar.mutateAsync({ id }), `Tomó ${d.folio}.`)}>
          Tomar seguimiento
        </Boton>}
        {gestion && d.responsableId === sesion.personaId && puedeLiberar(d) && <Boton disabled={ocupado}
          onClick={() => void ejecutar(() => liberar.mutateAsync({ id }), `Liberó ${d.folio}.`)}>
          Liberar seguimiento
        </Boton>}
        <Panel titulo={d.tipo === "suite" ? "Traza Suite por técnico" : "Dotación y avance por técnico"} bajada={d.tipo === "suite"
          ? "Registra la solicitud de Suite y el alta en sistema por separado. El correo de TI y el alta son requisitos para confirmar Suite."
          : "Consulta y prepara la dotación desde el preaviso. La asignación no acredita entrega: las entregas se confirman con el archivo de Logística."}>
          {gestion && d.tipo !== "suite" && estaAbierta(d.estado) && d.lineas.some((l) => lineaVigente(l) && lineaHabilitada(l)) &&
            <Link to="/logistica/importar-entregas" className="btn">Importar entregas</Link>}
          <div className="tbl-wrap">
            <table>
              <thead><tr><th scope="col">Técnico</th><th scope="col">{d.tipo === "suite" ? "Cuenta" : "Dotación"}</th><th scope="col">Avance</th>{gestion && d.tipo === "suite" && <th scope="col">Acción</th>}</tr></thead>
              <tbody>{[...d.lineas].sort((a, b) => Number(b.ingresoId === elegido) - Number(a.ingresoId === elegido)).map((l) => {
                 const bloqueos = l.bloqueos ?? [];
                 const registraSuite = bloqueos.some((b) => b.tipo === "solicitud_suite");
                 const registraAlta = bloqueos.some((b) => b.tipo === "alta_sistema");
                 const vigente = estaAbierta(d.estado) && lineaVigente(l);
                 const habilitada = lineaHabilitada(l);
                return (
                  <tr key={l.id}>
                    <td><b>{l.tecnico.nombre}</b><div className="sub">ID: {l.ingresoId}</div></td>
                     <td>{d.tipo !== "suite" && vigente && <div className="sub">{habilitada ? "Asignación habilitada" : "Dotación prevista · asignación bloqueada"}</div>}
                     {l.items.length ? <ul>{l.items.map((i) => <li key={i.id}>
                      {i.cantidad} × {ctx?.catalogo.find((c) => c.id === i.itemId)?.nombre ?? i.itemId}{i.talla ? ` · ${i.talla}` : ""}
                    </li>)}</ul> : "—"}</td>
                    <td>{textoFrente(l)}{(l.entregadaEl || l.entregaParcialEl) && <div className="sub">{fmt(l.entregadaEl ?? l.entregaParcialEl)}</div>}</td>
                     {gestion && d.tipo === "suite" && <td>{vigente && <>
                       {registraSuite && <Boton pequeno disabled={ocupado} onClick={() => void ejecutar(() => registrar.mutateAsync({ id, lineaId: l.id }), `Solicitud Suite registrada para ${l.tecnico.nombre}.`)}>Registrar solicitud Suite</Boton>}
                       {registraAlta && <Boton pequeno disabled={ocupado} onClick={() => void ejecutar(() => altaSistema.mutateAsync(l.ingresoId), `Alta en sistema registrada para ${l.tecnico.nombre}.`)}>Registrar alta en sistema</Boton>}
                       {habilitada && <Boton pequeno disabled={ocupado} onClick={() => void ejecutar(() => confirmar.mutateAsync({ id, lineaIds: [l.id] }), `Cuenta Suite confirmada para ${l.tecnico.nombre}.`)}>Confirmar cuenta Suite</Boton>}
                     </>}</td>}
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        </Panel>
        <Panel titulo="Historial" bajada="Del más reciente al más antiguo.">
          <Historial historial={d.historial} conComentario={gestion} ocupado={ocupado}
            onComentar={(texto) => ejecutar(() => comentar.mutateAsync({ id, texto }), "Comentario agregado.")} />
        </Panel>
      </>}
    </section>
  );
}

function lineaVigente(l: { estado: string }) {
  return l.estado === "pendiente" || l.estado === "lista";
}
