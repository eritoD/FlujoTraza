/** Diálogo para cancelar un ingreso con motivo obligatorio (useCancelarIngreso). */
import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Boton } from "@/components/Boton";
import { mensajeDeError } from "@/components/EstadoCarga";
import { useToast } from "@/components/Toast";
import type { Ingreso } from "@/domain/types";
import { ApiError } from "@/services/api";
import { invalidarTrasMutacion, useCancelarIngreso } from "@/services/queries";
import { CampoForm } from "../comun/CampoForm";
import { Dialogo } from "../comun/Dialogo";
import { Franja } from "../comun/Franja";
import comun from "../comun/comun.module.css";
import css from "./persona.module.css";

const MOTIVOS = [
  "Desiste antes de la firma de contrato",
  "No se presenta a firmar",
  "Preocupacional rechazado",
  "Proyecto cancela la vacante",
];

export function DialogoCancelar({ ingreso: t, abierto, onCerrar }: { ingreso: Ingreso; abierto: boolean; onCerrar: () => void }) {
  const cancelar = useCancelarIngreso();
  const toast = useToast();
  const qc = useQueryClient();
  const [motivo, setMotivo] = useState("");
  const [errMotivo, setErrMotivo] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);

  const cerrar = () => {
    setMotivo("");
    setErrMotivo(undefined);
    setError(null);
    onCerrar();
  };

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!motivo.trim()) {
      setErrMotivo("Indica el motivo de la cancelación.");
      document.getElementById("cancelar-motivo")?.focus();
      return;
    }
    try {
      await cancelar.mutateAsync({ ingresoId: t.id, motivo: motivo.trim() });
      toast(`Ingreso de ${t.tecnico.nombre} cancelado. Las áreas ya lo ven anulado.`);
      cerrar();
    } catch (err) {
      const campos = err instanceof ApiError ? (err.detalle?.campos as Record<string, string> | undefined) : undefined;
      if (campos?.motivo) setErrMotivo(campos.motivo);
      else setError(mensajeDeError(err));
      if (err instanceof ApiError && err.codigo === "transicion_invalida") void invalidarTrasMutacion(qc);
    }
  };

  return (
    <Dialogo abierto={abierto} titulo={`Cancelar el ingreso de ${t.tecnico.nombre}`} onCerrar={cerrar} ocupado={cancelar.isPending}>
      <form className={css.formDialogo} onSubmit={enviar} noValidate>
        <p className="sub">
          Se anulan sus tareas pendientes en todas las áreas, las entregas de Logística que no se hayan hecho y sus
          inscripciones a cursos. No se puede deshacer.
        </p>
        <CampoForm id="cancelar-motivo" etiqueta="Motivo" obligatorio error={errMotivo} ayuda="Queda registrado y lo ven todas las áreas.">
          {(a) => (
            <textarea
              {...a}
              data-foco-inicial
              rows={3}
              maxLength={240}
              value={motivo}
              onChange={(e) => {
                setMotivo(e.target.value);
                setErrMotivo(undefined);
              }}
              disabled={cancelar.isPending}
            />
          )}
        </CampoForm>
        <div className={css.motivos} role="group" aria-label="Motivos frecuentes">
          {MOTIVOS.map((m) => (
            <button
              key={m}
              type="button"
              className={css.motivo}
              aria-pressed={motivo === m}
              onClick={() => {
                setMotivo(m);
                setErrMotivo(undefined);
              }}
              disabled={cancelar.isPending}
            >
              {m}
            </button>
          ))}
        </div>
        {error ? (
          <Franja nivel="crit" role="alert">
            {error}
          </Franja>
        ) : null}
        <div className={comun.dialogoBotones}>
          <Boton onClick={cerrar} disabled={cancelar.isPending}>
            Volver
          </Boton>
          <Boton type="submit" className={css.peligro} disabled={cancelar.isPending}>
            {cancelar.isPending ? "Cancelando…" : "Cancelar ingreso"}
          </Boton>
        </div>
      </form>
    </Dialogo>
  );
}
