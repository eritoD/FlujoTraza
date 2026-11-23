/**
 * "Por técnico": cada técnico con sus tallas, sus ítems y el botón Entregar (o Crear cuenta) cuando su línea
 * está lista y sin bloqueo. Si espera a otra área, lo dice ("Espera a TI: Cuenta y correo").
 */
import { useEffect, useRef } from "react";
import { Boton } from "@/components/Boton";
import { Chip } from "@/components/Chip";
import { ETIQUETA_ESTADO_ITEM, ETIQUETA_ESTADO_LINEA } from "@/domain/constantes";
import { fmt } from "@/domain/fechas";
import type { Contexto, EstadoItemSolicitud, EstadoLinea, ItemSolicitud, ItemSolicitudId, LineaId, LineaSolicitud, Nivel, Solicitud } from "@/domain/types";
import { cantidadConUnidad, nombrePersona, textoEspera } from "./apoyo";
import css from "./solicitud.module.css";

interface Props {
  s: Solicitud;
  tecnicoElegido?: string | null;
  contexto: Contexto | undefined;
  /** Se pueden reservar o marcar faltantes ítem por ítem. */
  editable: boolean;
  /** Se puede entregar (la etapa lo permite y hay acción "entregar"). */
  puedeEntregar: boolean;
  ocupado: boolean;
  onEntregar: (lineaIds: LineaId[], tecnico: string) => void;
  onReservar: (ids: ItemSolicitudId[], texto: string) => void;
  onFaltante: (item: ItemSolicitud, linea: LineaSolicitud) => void;
}

const NIVEL_ITEM: Record<EstadoItemSolicitud, Nivel> = {
  pendiente: "neutral",
  reservado: "ok",
  faltante: "crit",
  entregado: "ok",
};

const NIVEL_LINEA: Record<EstadoLinea, Nivel> = {
  pendiente: "neutral",
  lista: "ok",
  entregada: "ok",
  anulada: "neutral",
};

export function LineasPorTecnico({ s, tecnicoElegido, contexto, editable, puedeEntregar, ocupado, onEntregar, onReservar, onFaltante }: Props) {
  const elegidaRef = useRef<HTMLTableRowElement>(null);
  useEffect(() => { elegidaRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }); }, [tecnicoElegido]);
  const catalogo = contexto?.catalogo ?? [];
  const suite = s.tipo === "suite";

  return (
    <div className={css.tablaWrap}>
      <table className={css.tablaApilable}>
        <thead>
          <tr>
            <th scope="col">Técnico</th>
            <th scope="col">{suite ? "Qué se crea" : "Qué recibe"}</th>
            <th scope="col">Situación</th>
            <th scope="col" className="r">
              <span className={css.oculto}>Entrega</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {s.lineas.map((l) => {
            const anulada = l.estado === "anulada";
            const bloqueada = l.bloqueadaPor.length > 0 && (l.estado === "pendiente" || l.estado === "lista");
            const entregable = puedeEntregar && l.estado === "lista" && !bloqueada;
            return (
              <tr key={l.id} ref={l.ingresoId === tecnicoElegido ? elegidaRef : undefined} data-seleccionada={l.ingresoId === tecnicoElegido || undefined} className={anulada ? css.anuladaFila : undefined}>
                <td>
                  <div className={css.item}>{l.tecnico.nombre}</div>
                  <div className="sub">{l.tecnico.cargo}</div>
                  {!suite ? (
                    <div className="sub">
                      Calzado {l.tecnico.tallas.calzado ?? "por definir"} · Ropa {l.tecnico.tallas.ropa ?? "por definir"}
                    </div>
                  ) : null}
                </td>
                <td data-etiqueta={suite ? "Qué se crea" : "Qué recibe"} className={css.ancho}>
                  <ul className={css.itemsLista}>
                    {l.items.map((i) => {
                      const cat = catalogo.find((c) => c.id === i.itemId);
                      const nombre = (cat?.nombre ?? i.itemId) + (i.talla ? ` ${i.talla}` : "");
                      const puedeTocar = editable && !anulada && l.estado !== "entregada" && cat?.controlaStock !== false;
                      return (
                        <li key={i.id}>
                          <span className={css.itemNombre}>
                            {nombre} <span className="sub">· {cantidadConUnidad(i.cantidad, cat?.unidad ?? "unidad")}</span>
                          </span>
                          {!anulada ? (
                            <Chip nivel={NIVEL_ITEM[i.estado]} className={css.chipItem}>
                              {ETIQUETA_ESTADO_ITEM[i.estado]}
                            </Chip>
                          ) : null}
                          {puedeTocar && (i.estado === "pendiente" || i.estado === "faltante") ? (
                            <Boton
                              variante="link"
                              disabled={ocupado}
                              onClick={() => onReservar([i.id], `Reservó ${nombre} para ${l.tecnico.nombre}.`)}
                            >
                              Reservar
                            </Boton>
                          ) : null}
                          {puedeTocar && i.estado === "pendiente" ? (
                            <Boton variante="link" disabled={ocupado} onClick={() => onFaltante(i, l)}>
                              Falta stock
                            </Boton>
                          ) : null}
                          {i.estado === "faltante" && i.nota ? <span className="sub">Nota: {i.nota}</span> : null}
                        </li>
                      );
                    })}
                  </ul>
                </td>
                <td data-etiqueta="Situación">
                  <Chip nivel={NIVEL_LINEA[l.estado]}>
                    {l.estado === "entregada" && suite ? "Cuenta creada" : ETIQUETA_ESTADO_LINEA[l.estado]}
                  </Chip>
                  {l.estado === "entregada" ? (
                    <div className="sub">
                      {fmt(l.entregadaEl)}
                      {l.entregadaPorId ? ` por ${nombrePersona(contexto, l.entregadaPorId)}` : ""}
                    </div>
                  ) : null}
                  {anulada ? <div className="sub">El técnico canceló su ingreso.</div> : null}
                  {bloqueada ? <div className={css.espera}>{textoEspera(l.bloqueadaPor)}</div> : null}
                  {l.estado === "pendiente" && !bloqueada ? <div className="sub">Faltan ítems por reservar.</div> : null}
                </td>
                <td className={`r ${css.acciones}`}>
                  {entregable ? (
                    <Boton pequeno className={css.entregar} disabled={ocupado} onClick={() => onEntregar([l.id], l.tecnico.nombre)}>
                      {suite ? "Crear cuenta" : "Entregar"}
                    </Boton>
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
