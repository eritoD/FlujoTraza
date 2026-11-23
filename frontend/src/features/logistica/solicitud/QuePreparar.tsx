/**
 * "Qué preparar": consolidado por ítem y talla (Ítem, Talla, Cantidad, Disponible en bodega, Estado)
 * con las acciones Reservar y Falta stock por fila.
 */
import { Boton } from "@/components/Boton";
import { Chip } from "@/components/Chip";
import type { ItemSolicitudId, SkuId } from "@/domain/types";
import { cantidadConUnidad, estadoFila, idsEnEstado, plural, type FilaConsolidada } from "./apoyo";
import css from "./solicitud.module.css";

interface Props {
  filas: FilaConsolidada[];
  /** Disponible en bodega por SKU (en bodega − apartado en todas las solicitudes abiertas). */
  disponibles: ReadonlyMap<SkuId, number>;
  /** Se pueden reservar o marcar faltantes (modo gestión y etapa que lo permite). */
  editable: boolean;
  ocupado: boolean;
  onReservar: (ids: ItemSolicitudId[], texto: string) => void;
  onFaltante: (fila: FilaConsolidada) => void;
  onPendiente: (ids: ItemSolicitudId[], texto: string) => void;
}

function nombreConTalla(f: FilaConsolidada): string {
  return f.talla ? `${f.nombre} talla ${f.talla}` : f.nombre;
}

function paraQuien(f: FilaConsolidada): string {
  const nombres = [...new Set(f.items.map((x) => x.linea.tecnico.nombre))];
  if (nombres.length <= 3) return `Para ${nombres.join(", ")}`;
  return `Para ${nombres.length} técnicos`;
}

export function QuePreparar({ filas, disponibles, editable, ocupado, onReservar, onFaltante, onPendiente }: Props) {
  return (
    <div className={css.tablaWrap}>
      <table className={css.tablaApilable}>
        <thead>
          <tr>
            <th scope="col">Ítem</th>
            <th scope="col">Talla</th>
            <th scope="col" className="r">
              Cantidad
            </th>
            <th scope="col" className="r">
              Disponible en bodega
            </th>
            <th scope="col">Estado</th>
            {editable ? (
              <th scope="col" className="r">
                <span className={css.oculto}>Acciones</span>
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => {
            const e = f.porEstado;
            const porReservar = idsEnEstado(f, ["pendiente", "faltante"]);
            const pendientes = idsEnEstado(f, ["pendiente"]);
            const faltantes = idsEnEstado(f, ["faltante"]);
            const reservados = idsEnEstado(f, ["reservado"]);
            const disponible = disponibles.get(f.skuId);
            const necesita = e.pendiente + e.faltante;
            const noAlcanza = f.controlaStock && disponible !== undefined && necesita > 0 && disponible < necesita;
            const estado = estadoFila(f);
            const nombre = nombreConTalla(f);
            return (
              <tr key={f.skuId}>
                <td>
                  <div className={css.item}>{f.nombre}</div>
                  <div className="sub">{paraQuien(f)}</div>
                </td>
                <td data-etiqueta="Talla">{f.talla ?? <span className="sub">Única</span>}</td>
                <td data-etiqueta="Cantidad" className="r num">
                  {cantidadConUnidad(f.cantidad, f.unidad)}
                </td>
                <td data-etiqueta="Disponible en bodega" className="r num">
                  {!f.controlaStock ? (
                    <span className="sub">No aplica</span>
                  ) : disponible === undefined ? (
                    <span className="sub">—</span>
                  ) : (
                    <span
                      className={noAlcanza ? "crit-t" : undefined}
                      data-tip={noAlcanza ? `Faltan ${necesita - Math.max(0, disponible)} para cubrir lo que queda por reservar` : undefined}
                    >
                      {Math.max(0, disponible)}
                    </span>
                  )}
                </td>
                <td data-etiqueta="Estado">
                  <Chip nivel={estado.nivel}>{estado.texto}</Chip>
                  {f.notas.map((n) => (
                    <div key={n} className="sub">
                      Nota: {n}
                    </div>
                  ))}
                </td>
                {editable ? (
                  <td className={`r ${css.acciones}`}>
                    {porReservar.length ? (
                      <Boton
                        pequeno
                        disabled={ocupado}
                        onClick={() => onReservar(porReservar, `Reservó ${nombre}.`)}
                        aria-label={`Reservar ${nombre}`}
                      >
                        Reservar
                      </Boton>
                    ) : null}
                    {pendientes.length && f.controlaStock ? (
                      <Boton pequeno disabled={ocupado} onClick={() => onFaltante(f)} aria-label={`Marcar falta de stock de ${nombre}`}>
                        Falta stock
                      </Boton>
                    ) : null}
                    {faltantes.length ? (
                      <Boton
                        variante="link"
                        disabled={ocupado}
                        onClick={() => onPendiente(faltantes, `Quitó la falta de stock de ${nombre}.`)}
                      >
                        Quitar falta
                      </Boton>
                    ) : null}
                    {!porReservar.length && reservados.length && f.controlaStock ? (
                      <Boton
                        variante="link"
                        disabled={ocupado}
                        onClick={() => onPendiente(reservados, `Deshizo la reserva de ${nombre}.`)}
                        data-tip={`Devuelve ${plural(reservados.length, "la unidad", "las unidades")} a bodega`}
                      >
                        Deshacer reserva
                      </Boton>
                    ) : null}
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
