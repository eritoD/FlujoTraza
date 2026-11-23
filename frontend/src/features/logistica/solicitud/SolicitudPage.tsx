/**
 * Detalle de una solicitud (ARQUITECTURA.md §10.6).
 * modo "gestion" (bodega, /logistica/solicitudes/:id): acción principal, reservas, faltantes, entregas y comentarios.
 * modo "lectura" (jefatura, /jefatura/solicitudes/:id): mismas secciones sin botones.
 */
import { useMemo, useState } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import { useSesion } from "@/app/SesionContext";
import { EstadoCarga } from "@/components/EstadoCarga";
import { Panel } from "@/components/Panel";
import { Vacio } from "@/components/Vacio";
import type { ItemSolicitud, ItemSolicitudId, LineaId, LineaSolicitud, SkuId } from "@/domain/types";
import { ApiError } from "@/services/api";
import {
  useActualizarItems,
  useCambiarEstadoSolicitud,
  useCatastro,
  useComentarSolicitud,
  useContexto,
  useEntregarLineas,
  useLiberarSolicitud,
  useSolicitud,
  useTomarSolicitud,
} from "@/services/queries";
import { AccionPrincipal } from "./AccionPrincipal";
import { cantidadConUnidad, consolidar, plural, type FilaConsolidada } from "./apoyo";
import { AvisoError } from "./AvisoError";
import { DialogoFaltante, type PedidoFaltante } from "./DialogoFaltante";
import { EncabezadoSolicitud } from "./EncabezadoSolicitud";
import { Historial } from "./Historial";
import { LineasPorTecnico } from "./LineasPorTecnico";
import { QuePreparar } from "./QuePreparar";
import { useEjecutar } from "./useEjecutar";
import css from "./solicitud.module.css";

type Vista = "items" | "tecnicos";

function listaNombres(nombres: string[]): string {
  if (nombres.length <= 1) return nombres.join("");
  return `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

export default function SolicitudPage(p: { modo: "gestion" | "lectura" }) {
  const { id } = useParams();
  const [params] = useSearchParams();
  const location = useLocation();
  const retorno = location.state?.volverBodega;
  const volverBodega = typeof retorno === "string" && /^\/logistica\/bandeja(?:\?|$)/.test(retorno) ? retorno : "/logistica/bandeja";
  const tecnicoElegido = params.get("tecnico");
  const lectura = p.modo === "lectura";
  const { sesion } = useSesion();
  const contexto = useContexto();
  const consulta = useSolicitud(id);
  const catastro = useCatastro();

  const tomar = useTomarSolicitud();
  const liberar = useLiberarSolicitud();
  const cambiarEstado = useCambiarEstadoSolicitud();
  const actualizarItems = useActualizarItems();
  const entregar = useEntregarLineas();
  const comentar = useComentarSolicitud();
  const { ejecutar, error, limpiar, ocupado } = useEjecutar();

  const [vistaElegida, setVistaElegida] = useState<Vista | null>(null);
  const [faltante, setFaltante] = useState<PedidoFaltante | null>(null);

  const ctx = contexto.data;
  const d = consulta.data;
  const filas = useMemo(() => (d ? consolidar(d, ctx?.catalogo ?? []) : []), [d, ctx]);
  const disponibles = useMemo(() => {
    const m = new Map<SkuId, number>();
    for (const f of catastro.data?.filas ?? []) m.set(f.skuId, f.disponible);
    return m;
  }, [catastro.data]);

  const volver = lectura ? (
    <Link to="/jefatura/resumen" className={css.volver}>
      Volver al resumen
    </Link>
  ) : (
    <Link to={volverBodega} className={css.volver}>
      Volver al centro de atención
    </Link>
  );

  if (!id || (consulta.isError && consulta.error instanceof ApiError && consulta.error.codigo === "no_encontrado")) {
    return (
      <section className="view">
        <div>{volver}</div>
        <div className="panel">
          <Vacio>No existe la solicitud {id}. Puede que el enlace esté incompleto.</Vacio>
        </div>
      </section>
    );
  }
  if (consulta.isError) {
    return (
      <section className="view">
        <div>{volver}</div>
        <EstadoCarga error={consulta.error} onReintentar={() => void consulta.refetch()} />
      </section>
    );
  }
  if (!d) {
    return (
      <section className="view">
        <div>{volver}</div>
        <EstadoCarga texto="Cargando solicitud…" />
      </section>
    );
  }

  const editable = !lectura && (d.estado === "tomada" || d.estado === "en_preparacion" || d.estado === "lista");
  const puedeEntregar = !lectura && d.accionesDisponibles.includes("entregar");
  const vista: Vista = vistaElegida ?? (tecnicoElegido ? "tecnicos" : d.estado === "lista" || d.estado === "entregada" || d.tipo === "suite" ? "tecnicos" : "items");
  const sid = d.id;

  /* ---------- Acciones ---------- */

  const reservar = (itemIds: ItemSolicitudId[], exito: string) =>
    void ejecutar(() => actualizarItems.mutateAsync({ id: sid, itemIds, estado: "reservado" }), exito);
  const aPendiente = (itemIds: ItemSolicitudId[], exito: string) =>
    void ejecutar(() => actualizarItems.mutateAsync({ id: sid, itemIds, estado: "pendiente" }), exito);
  const entregarLineas = (lineaIds: LineaId[], quien?: string) => {
    const verbo = d.tipo === "suite" ? "Cuenta creada" : "Entregado";
    const exito = quien
      ? `${verbo} para ${quien}.`
      : `${d.tipo === "suite" ? "Cuentas creadas" : "Entrega registrada"} para ${lineaIds.length} ${plural(lineaIds.length, "técnico", "técnicos")}.`;
    void ejecutar(() => entregar.mutateAsync({ id: sid, lineaIds }), exito);
  };

  const pedirFaltanteFila = (f: FilaConsolidada) => {
    const pendientes = f.items.filter((x) => x.item.estado === "pendiente" && x.linea.estado !== "entregada");
    const unidades = pendientes.reduce((s, x) => s + x.item.cantidad, 0);
    const nombres = [...new Set(pendientes.map((x) => x.linea.tecnico.nombre))];
    setFaltante({
      itemIds: pendientes.map((x) => x.item.id),
      titulo: f.talla ? `${f.nombre} · talla ${f.talla}` : f.nombre,
      detalle: `${cantidadConUnidad(unidades, f.unidad)} para ${nombres.length > 3 ? `${nombres.length} técnicos` : listaNombres(nombres)}`,
    });
  };
  const pedirFaltanteItem = (i: ItemSolicitud, l: LineaSolicitud) => {
    const cat = ctx?.catalogo.find((c) => c.id === i.itemId);
    const nombre = cat?.nombre ?? i.itemId;
    setFaltante({
      itemIds: [i.id],
      titulo: i.talla ? `${nombre} · talla ${i.talla}` : nombre,
      detalle: `${cantidadConUnidad(i.cantidad, cat?.unidad ?? "unidad")} para ${l.tecnico.nombre}`,
    });
  };
  const confirmarFaltante = (nota: string) => {
    if (!faltante) return;
    const pedido = faltante;
    setFaltante(null);
    void ejecutar(
      () => actualizarItems.mutateAsync({ id: sid, itemIds: pedido.itemIds, estado: "faltante", nota: nota || undefined }),
      `Marcó falta de stock: ${pedido.titulo}. La jefatura recibe el aviso.`,
    );
  };

  const hayFaltante = d.faltaStock;

  return (
    <section className="view">
      <div>{volver}</div>

      <EncabezadoSolicitud d={d} contexto={ctx} personaId={sesion.personaId} modo={p.modo} />

      <AvisoError mensaje={error} onCerrar={limpiar} />

      <AccionPrincipal
        d={d}
        contexto={ctx}
        personaId={sesion.personaId}
        modo={p.modo}
        ocupado={ocupado}
        onTomar={() => void ejecutar(() => tomar.mutateAsync({ id: sid }), `Tomó ${d.folio}. Ahora está a su nombre.`)}
        onIniciar={() =>
          void ejecutar(() => cambiarEstado.mutateAsync({ id: sid, estado: "en_preparacion" }), "Solicitud en preparación.")
        }
        onMarcarLista={() =>
          void ejecutar(() => cambiarEstado.mutateAsync({ id: sid, estado: "lista" }), "Solicitud lista para entrega.")
        }
        onVolver={() =>
          void ejecutar(() => cambiarEstado.mutateAsync({ id: sid, estado: "en_preparacion" }), "La solicitud volvió a preparación.")
        }
        onLiberar={() =>
          void ejecutar(() => liberar.mutateAsync({ id: sid }), `Liberó ${d.folio}. Volvió a la bandeja sin responsable.`)
        }
        onEntregar={(ids) => entregarLineas(ids)}
      />

      <div className="panel">
        <div className="panel-h">
          <div>
            <h2>{vista === "items" ? "Qué preparar" : "Por técnico"}</h2>
            <p>
              {vista === "items"
                ? "Todo lo que se pide, sumado por ítem y talla."
                : d.tipo === "suite"
                  ? "Cada técnico y su cuenta. Se crea cuando TI tiene lista la cuenta y el correo."
                  : "Cada técnico con sus tallas. Se entrega a cada uno cuando tiene todo reservado."}
              {hayFaltante ? " Hay ítems sin stock: la jefatura ya fue avisada." : ""}
            </p>
          </div>
          <div className={css.alternar} role="group" aria-label="Cómo ver los ítems">
            <button type="button" aria-pressed={vista === "items"} onClick={() => setVistaElegida("items")}>
              Qué preparar
            </button>
            <button type="button" aria-pressed={vista === "tecnicos"} onClick={() => setVistaElegida("tecnicos")}>
              Por técnico
            </button>
          </div>
        </div>
        {!lectura && d.estado === "nueva" ? (
          <p className={css.pista}>Tome la solicitud para empezar a reservar y entregar.</p>
        ) : null}
        <div className={css.seccion}>
          {vista === "items" ? (
            filas.length ? (
              <QuePreparar
                filas={filas}
                disponibles={disponibles}
                editable={editable}
                ocupado={ocupado}
                onReservar={reservar}
                onFaltante={pedirFaltanteFila}
                onPendiente={aPendiente}
              />
            ) : (
              <Vacio>Esta solicitud no tiene ítems vigentes.</Vacio>
            )
          ) : (
            <LineasPorTecnico
              s={d}
              tecnicoElegido={tecnicoElegido}
              contexto={ctx}
              editable={editable}
              puedeEntregar={puedeEntregar}
              ocupado={ocupado}
              onEntregar={(ids, quien) => entregarLineas(ids, quien)}
              onReservar={reservar}
              onFaltante={pedirFaltanteItem}
            />
          )}
        </div>
      </div>

      <Panel titulo="Historial" bajada="Del más reciente al más antiguo.">
        <Historial
          historial={d.historial}
          conComentario={!lectura}
          ocupado={ocupado}
          onComentar={(texto) => ejecutar(() => comentar.mutateAsync({ id: sid, texto }), "Comentario agregado.")}
        />
      </Panel>

      {!lectura ? (
        <DialogoFaltante pedido={faltante} ocupado={ocupado} onConfirmar={confirmarFaltante} onCancelar={() => setFaltante(null)} />
      ) : null}
    </section>
  );
}
