/**
 * Ejecuta una acción de bodega con un solo patrón: marca "ocupado", muestra un aviso breve si sale bien
 * y, si falla, deja una frase clara en `error`. Ante conflictos refresca los datos para mostrar el estado real.
 */
import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/Toast";
import { ApiError } from "@/services/api";
import { invalidarTrasMutacion } from "@/services/queries";
import { mensajeAccion } from "./apoyo";

const REFRESCAR_EN = new Set(["conflicto", "transicion_invalida", "linea_bloqueada", "no_encontrado"]);

export function useEjecutar() {
  const qc = useQueryClient();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const ejecutar = useCallback(
    async (accion: () => Promise<unknown>, exito?: string): Promise<boolean> => {
      setError(null);
      setOcupado(true);
      try {
        await accion();
        if (exito) toast(exito);
        return true;
      } catch (e) {
        setError(mensajeAccion(e));
        if (e instanceof ApiError && REFRESCAR_EN.has(e.codigo)) void invalidarTrasMutacion(qc);
        return false;
      } finally {
        setOcupado(false);
      }
    },
    [qc, toast],
  );

  const limpiar = useCallback(() => setError(null), []);

  return { ejecutar, error, limpiar, ocupado };
}
