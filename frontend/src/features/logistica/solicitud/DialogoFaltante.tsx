/**
 * Diálogo breve para declarar falta de stock: confirma el ítem y la talla, y permite una nota opcional
 * para la jefatura ("llega el 18 nov"). Usa <dialog> nativo: Escape cierra y el foco queda dentro.
 */
import { useEffect, useId, useRef, useState } from "react";
import { Boton } from "@/components/Boton";
import type { ItemSolicitudId } from "@/domain/types";
import css from "./solicitud.module.css";

export interface PedidoFaltante {
  itemIds: ItemSolicitudId[];
  /** "Zapatos de seguridad · talla 42". */
  titulo: string;
  /** "2 pares para Ana Pérez y Juan Soto". */
  detalle: string;
}

interface Props {
  pedido: PedidoFaltante | null;
  ocupado: boolean;
  onConfirmar: (nota: string) => void;
  onCancelar: () => void;
}

export function DialogoFaltante({ pedido, ocupado, onConfirmar, onCancelar }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [nota, setNota] = useState("");
  const idTitulo = useId();
  const idNota = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (pedido) {
      setNota("");
      if (!d.open) d.showModal();
    } else if (d.open) {
      d.close();
    }
  }, [pedido]);

  return (
    <dialog
      ref={ref}
      className={css.dialogo}
      aria-labelledby={idTitulo}
      onCancel={(e) => {
        e.preventDefault();
        onCancelar();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancelar();
      }}
    >
      {pedido ? (
        <form
          method="dialog"
          className={css.dialogoCuerpo}
          onSubmit={(e) => {
            e.preventDefault();
            onConfirmar(nota.trim());
          }}
        >
          <h2 id={idTitulo}>Marcar falta de stock</h2>
          <div className={css.dialogoItem}>
            <b>{pedido.titulo}</b>
            <span className="sub">{pedido.detalle}</span>
          </div>
          <p className="sub">
            La solicitud queda marcada con “Falta stock” y la jefatura recibe un aviso. Cuando llegue, use “Reservar” en
            la misma fila.
          </p>
          <div className="field">
            <label htmlFor={idNota}>Nota para la jefatura (opcional)</label>
            <textarea
              id={idNota}
              rows={2}
              maxLength={200}
              placeholder="Por ejemplo: llega el 18 nov"
              value={nota}
              onChange={(e) => setNota(e.target.value)}
            />
          </div>
          <div className={css.dialogoBotones}>
            <Boton onClick={onCancelar} disabled={ocupado}>
              Cancelar
            </Boton>
            <Boton type="submit" variante="primario" disabled={ocupado}>
              {ocupado ? "Guardando…" : "Marcar falta de stock"}
            </Boton>
          </div>
        </form>
      ) : null}
    </dialog>
  );
}
