/**
 * Tarea de RRHH: firma de contrato. Registra la fecha de firma con useCerrarTarea y explica los
 * rechazos (tarea bloqueada, fecha inválida, ya cerrada).
 */
import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Boton } from "@/components/Boton";
import { Chip } from "@/components/Chip";
import { mensajeDeError } from "@/components/EstadoCarga";
import { useToast } from "@/components/Toast";
import { TAREA_POR_ID } from "@/domain/constantes";
import { diasHabiles, fmt, fmtCorto } from "@/domain/fechas";
import type { Contexto, Ingreso, TareaDefId } from "@/domain/types";
import { ApiError } from "@/services/api";
import { invalidarTrasMutacion, useCerrarTarea } from "@/services/queries";
import { CampoForm } from "../comun/CampoForm";
import { Franja } from "../comun/Franja";
import { diasHab, nombrePersona } from "../comun/apoyo";
import css from "./persona.module.css";

export function FirmaContrato({ ingreso: t, contexto: ctx }: { ingreso: Ingreso; contexto: Contexto }) {
  const k = t.tareas.contrato;
  const cerrar = useCerrarTarea();
  const toast = useToast();
  const qc = useQueryClient();
  const [fecha, setFecha] = useState(ctx.hoy);
  const [errFecha, setErrFecha] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);

  const preocupacionalOk = t.tecnico.preocupacional.resultado === "aprobado";
  const restante = diasHabiles(ctx.hoy, k.plazo, ctx.feriados);

  const firmar = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setErrFecha(undefined);
    if (!fecha) {
      setErrFecha("Indica la fecha de firma.");
      return;
    }
    try {
      await cerrar.mutateAsync({ ingresoId: t.id, tareaDefId: "contrato", fecha });
      toast(`Contrato de ${t.tecnico.nombre} firmado el ${fmt(fecha)}. TI ya puede crear su cuenta.`);
    } catch (err) {
      if (err instanceof ApiError) {
        const campos = err.detalle?.campos as Record<string, string> | undefined;
        if (err.codigo === "validacion" && campos?.fecha) {
          setErrFecha(campos.fecha);
          return;
        }
        if (err.codigo === "tarea_bloqueada") {
          const por = (err.detalle?.bloqueadaPor as TareaDefId[] | undefined) ?? [];
          setError(`Todavía no se puede firmar: espera ${por.map((d) => TAREA_POR_ID[d]?.nombre ?? d).join(" y ") || "otra tarea"}.`);
          return;
        }
        if (err.codigo === "transicion_invalida" || err.codigo === "no_encontrado") void invalidarTrasMutacion(qc);
      }
      setError(mensajeDeError(err));
    }
  };

  if (t.cancelado) return null;

  return (
    <section className={`panel ${css.accion}`} aria-labelledby="firma-titulo" data-estado={k.cerradaEl && k.estado !== "tarde" ? "ok" : k.estado}>
      <div className="panel-h">
        <div>
          <h2 id="firma-titulo">Firma de contrato</h2>
          <p>
            Tarea de RRHH · {nombrePersona(ctx, k.responsableId)} · plazo {fmtCorto(k.plazo)} (D−3)
          </p>
        </div>
        {k.cerradaEl ? (
          <Chip nivel={k.estado === "tarde" ? "warn" : "ok"}>
            {k.estado === "tarde" ? `Firmado con ${diasHab(k.atraso)} de atraso` : "Firmado a tiempo"}
          </Chip>
        ) : k.estado === "vencida" ? (
          <Chip nivel="crit">Vencido hace {diasHab(k.atraso)}</Chip>
        ) : k.estado === "porvencer" ? (
          <Chip nivel="warn">Vence {restante === 0 ? "hoy" : "mañana"}</Chip>
        ) : (
          <Chip nivel="neutral">Quedan {diasHab(restante)}</Chip>
        )}
      </div>
      <div className="panel-b">
        {k.cerradaEl ? (
          <p className={css.textoAccion}>
            Firmado el <b>{fmtCorto(k.cerradaEl)}</b>. Con esto TI crea la cuenta y correo, y Logística la cuenta Suite.
          </p>
        ) : !preocupacionalOk ? (
          <Franja nivel="warn">
            El preocupacional está <b>{t.tecnico.preocupacional.resultado}</b>. Registra el resultado aprobado en la ficha antes de firmar el contrato.
          </Franja>
        ) : (
          <form className={css.formAccion} onSubmit={firmar} noValidate>
            <p className={css.textoAccion}>
              Al registrar la firma se confirma el ingreso: TI puede crear la cuenta y correo, y se habilita la cuenta Suite.
            </p>
            <div className={css.filaAccion}>
              <CampoForm id="firma-fecha" etiqueta="Fecha de firma" error={errFecha}>
                {(a) => (
                  <input
                    {...a}
                    type="date"
                    value={fecha}
                    min={t.preAviso}
                    max={ctx.hoy}
                    onChange={(e) => {
                      setFecha(e.target.value);
                      setErrFecha(undefined);
                    }}
                    disabled={cerrar.isPending}
                  />
                )}
              </CampoForm>
              <Boton type="submit" variante="primario" disabled={cerrar.isPending}>
                {cerrar.isPending ? "Registrando…" : "Registrar firma"}
              </Boton>
            </div>
          </form>
        )}
        {error ? (
          <div className={css.errorAccion}>
            <Franja nivel="crit" role="alert" acciones={<Boton variante="link" onClick={() => setError(null)}>Cerrar</Boton>}>
              {error}
            </Franja>
          </div>
        ) : null}
      </div>
    </section>
  );
}
