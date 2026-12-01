import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Boton } from "@/components/Boton";
import { Campo } from "@/components/Campo";
import { mensajeDeError } from "@/components/EstadoCarga";
import type { EventoAcreditacion } from "@/domain/acreditacion";
import css from "./acreditacion.module.css";

export type EnviarEvento = (evento: EventoAcreditacion) => Promise<unknown>;

export function valor(datos: FormData, campo: string): string {
  const dato = datos.get(campo);
  return typeof dato === "string" ? dato.trim() : "";
}

export function requerido(datos: FormData, campo: string, mensaje: string): string {
  const texto = valor(datos, campo);
  if (!texto) throw new Error(mensaje);
  return texto;
}

export function CampoEvento({ etiqueta, children }: { etiqueta: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return <Campo etiqueta={etiqueta} htmlFor={id}>{children(id)}</Campo>;
}

interface FormularioEventoProps {
  etiqueta: string;
  boton: string;
  enviar: EnviarEvento;
  evento: (datos: FormData) => EventoAcreditacion;
  ocupado: boolean;
  bloqueado?: boolean;
  primario?: boolean;
  exito?: string;
  limpiarAlGuardar?: boolean;
  children?: ReactNode;
}

export function FormularioEvento({
  etiqueta, boton, enviar, evento, ocupado, bloqueado, primario, exito, limpiarAlGuardar, children,
}: FormularioEventoProps) {
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<{ texto: string; error: boolean }>();
  const enCurso = useRef(false);

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (ocupado || bloqueado || enCurso.current) return;
    const form = e.currentTarget;
    setMensaje(undefined);
    try {
      const accion = evento(new FormData(form));
      enCurso.current = true;
      setGuardando(true);
      await enviar(accion);
      if (limpiarAlGuardar) form.reset();
      if (exito) setMensaje({ texto: exito, error: false });
    } catch (error) {
      setMensaje({ texto: mensajeDeError(error), error: true });
    } finally {
      enCurso.current = false;
      setGuardando(false);
    }
  }

  return (
    <form className={css.formulario} aria-label={etiqueta} onSubmit={guardar}>
      <fieldset disabled={ocupado || guardando} className={css.campos}>
        {children}
        <div className={css.acciones}>
          <Boton type="submit" variante={primario ? "primario" : "normal"} disabled={bloqueado}>
            {guardando ? "Guardando…" : boton}
          </Boton>
        </div>
      </fieldset>
      {mensaje && (
        <p className={mensaje.error ? css.error : css.exito} role={mensaje.error ? "alert" : "status"}>{mensaje.texto}</p>
      )}
    </form>
  );
}
