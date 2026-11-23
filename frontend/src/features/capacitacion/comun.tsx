/**
 * Piezas compartidas de la vista de Capacitación: etiqueta de curso con su color, diálogo modal nativo,
 * franja de error y el patrón "ejecutar acción" (ocupado, aviso breve, error claro, refresco ante conflictos).
 */
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Boton } from "@/components/Boton";
import { useToast } from "@/components/Toast";
import { CURSO_POR_ID } from "@/domain/constantes";
import type { CursoId } from "@/domain/types";
import { ApiError } from "@/services/api";
import { invalidarTrasMutacion } from "@/services/queries";
import { COLOR_CURSO, mensajeCapacitacion } from "./apoyo";
import css from "./comun.module.css";

/** Etiqueta del curso con su color (el texto siempre acompaña al color). */
export function EtiquetaCurso({ cursoId, largo }: { cursoId: CursoId; largo?: boolean }) {
  const c = CURSO_POR_ID[cursoId];
  return (
    <span className={css.curso} style={{ ["--curso" as string]: COLOR_CURSO[cursoId] }}>
      <i aria-hidden="true" className={c.modalidad === "online" ? css.online : undefined} />
      {largo ? c.nombre : c.corto}
    </span>
  );
}

/** Leyenda de cursos: color, nombre, horario y modalidad. */
export function LeyendaCursos({ cursos }: { cursos: readonly CursoId[] }) {
  return (
    <ul className={css.leyenda} aria-label="Cursos">
      {cursos.map((id) => {
        const c = CURSO_POR_ID[id];
        return (
          <li key={id}>
            <EtiquetaCurso cursoId={id} largo />
            <span className="sub">
              {c.horaInicio}–{c.horaFin} · {c.modalidad === "online" ? "en línea" : "presencial"}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Franja de error de una acción, con botón para cerrarla. */
export function AvisoError({ mensaje, onCerrar, children }: { mensaje: string | null; onCerrar?: () => void; children?: ReactNode }) {
  if (!mensaje) return null;
  return (
    <div className={css.error} role="alert">
      <div>
        <span>{mensaje}</span>
        {children}
      </div>
      {onCerrar ? (
        <Boton variante="link" onClick={onCerrar}>
          Cerrar
        </Boton>
      ) : null}
    </div>
  );
}

interface DialogoProps {
  abierto: boolean;
  titulo: string;
  onCerrar: () => void;
  children: ReactNode;
  ancho?: number;
}

/**
 * Diálogo modal con <dialog> nativo: showModal deja el resto de la página inerte (el foco queda dentro),
 * Escape y clic en el fondo cierran, y el foco vuelve al elemento que lo abrió.
 */
export function Dialogo({ abierto, titulo, onCerrar, children, ancho = 480 }: DialogoProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const previo = useRef<HTMLElement | null>(null);
  const idTitulo = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) {
      previo.current = document.activeElement as HTMLElement | null;
      d.showModal();
      const inicial = d.querySelector<HTMLElement>("[data-foco-inicial]");
      inicial?.focus();
    } else if (!abierto && d.open) {
      d.close();
      if (previo.current && document.contains(previo.current)) previo.current.focus();
    }
  }, [abierto]);

  return (
    <dialog
      ref={ref}
      className={css.dialogo}
      style={{ width: `min(${ancho}px, calc(100vw - 32px))` }}
      aria-labelledby={idTitulo}
      onCancel={(e) => {
        e.preventDefault();
        onCerrar();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCerrar();
      }}
    >
      {abierto ? (
        <div className={css.dialogoCuerpo}>
          <h2 id={idTitulo}>{titulo}</h2>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}

const REFRESCAR_EN = new Set(["conflicto", "transicion_invalida", "tarea_bloqueada", "no_encontrado"]);

/** Ejecuta una mutación: marca ocupado, muestra un aviso si sale bien y deja una frase clara si falla. */
export function useAccion() {
  const qc = useQueryClient();
  const toast = useToast();
  const [error, setError] = useState<{ mensaje: string; e: unknown } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const ejecutar = useCallback(
    async <T,>(accion: () => Promise<T>, exito?: string | ((r: T) => string)): Promise<T | undefined> => {
      setError(null);
      setOcupado(true);
      try {
        const r = await accion();
        if (exito) toast(typeof exito === "function" ? exito(r) : exito);
        return r;
      } catch (e) {
        setError({ mensaje: mensajeCapacitacion(e), e });
        if (e instanceof ApiError && REFRESCAR_EN.has(e.codigo)) void invalidarTrasMutacion(qc);
        return undefined;
      } finally {
        setOcupado(false);
      }
    },
    [qc, toast],
  );

  const limpiar = useCallback(() => setError(null), []);
  return { ejecutar, error, limpiar, ocupado, setError };
}
