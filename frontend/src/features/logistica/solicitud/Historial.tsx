/** Historial de la solicitud, del más reciente al más antiguo, con campo para comentar (solo en gestión). */
import { useId, useState } from "react";
import { Boton } from "@/components/Boton";
import { fmt } from "@/domain/fechas";
import type { EventoSolicitud } from "@/domain/types";
import { horaDe } from "./apoyo";
import css from "./solicitud.module.css";

interface Props {
  historial: EventoSolicitud[];
  /** Muestra el campo de comentario. */
  conComentario: boolean;
  ocupado: boolean;
  onComentar: (texto: string) => Promise<boolean>;
}

export function Historial({ historial, conComentario, ocupado, onComentar }: Props) {
  const [texto, setTexto] = useState("");
  const idCampo = useId();
  const eventos = [...historial].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id.localeCompare(a.id));

  return (
    <div className={css.historial}>
      {conComentario ? (
        <form
          className={css.comentar}
          onSubmit={async (e) => {
            e.preventDefault();
            if (!texto.trim()) return;
            if (await onComentar(texto.trim())) setTexto("");
          }}
        >
          <div className="field">
            <label htmlFor={idCampo}>Agregar un comentario</label>
            <textarea
              id={idCampo}
              rows={2}
              maxLength={500}
              placeholder="Queda en el historial y lo ve la jefatura"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
            />
          </div>
          <Boton type="submit" disabled={ocupado || !texto.trim()}>
            Agregar comentario
          </Boton>
        </form>
      ) : null}

      {eventos.length ? (
        <ol className={css.eventos}>
          {eventos.map((ev) => (
            <li key={ev.id} className={ev.tipo === "comentario" ? css.comentario : undefined}>
              <time dateTime={ev.fecha} className={css.cuando}>
                {fmt(ev.fecha.slice(0, 10))}
                {horaDe(ev.fecha) ? ` · ${horaDe(ev.fecha)}` : ""}
              </time>
              <span>{ev.texto}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="sub">Sin movimientos todavía.</p>
      )}
    </div>
  );
}
