import { useCallback, useEffect, useState } from "react";
import type { AvisoId } from "@/domain/types";

export const CLAVE_AVISOS_VISTOS = "traza.avisosVistos";
const EVENTO_VISTOS = "traza:avisos-vistos";
let memoria: AvisoId[] = [];

export function interpretarVistos(texto: string | null): AvisoId[] {
  try {
    const datos: unknown = JSON.parse(texto ?? "[]");
    return Array.isArray(datos) ? [...new Set(datos.filter((id): id is string => typeof id === "string" && id.length > 0))] : [];
  } catch { return []; }
}

export function unirVistos(anteriores: readonly AvisoId[], nuevos: readonly AvisoId[]): AvisoId[] {
  return [...new Set([...anteriores, ...nuevos])];
}

function leer(): AvisoId[] {
  try { return unirVistos(memoria, interpretarVistos(localStorage.getItem(CLAVE_AVISOS_VISTOS))); }
  catch { return memoria; }
}

/** Comparte los vistos entre componentes y pestañas; sin almacenamiento queda el respaldo en memoria. */
export function useAvisosVistos() {
  const [vistos, setVistos] = useState(leer);
  useEffect(() => {
    const actualizar = () => setVistos(leer());
    const alGuardar = (e: StorageEvent) => {
      if (e.key === CLAVE_AVISOS_VISTOS || e.key === null) actualizar();
    };
    window.addEventListener(EVENTO_VISTOS, actualizar);
    window.addEventListener("storage", alGuardar);
    return () => {
      window.removeEventListener(EVENTO_VISTOS, actualizar);
      window.removeEventListener("storage", alGuardar);
    };
  }, []);

  const marcarVistos = useCallback((ids: readonly AvisoId[]) => {
    if (!ids.length) return;
    memoria = unirVistos(leer(), ids);
    try { localStorage.setItem(CLAVE_AVISOS_VISTOS, JSON.stringify(memoria)); }
    catch { /* Se conserva el respaldo en memoria cuando el navegador no permite persistir. */ }
    setVistos(memoria);
    window.dispatchEvent(new Event(EVENTO_VISTOS));
  }, []);

  return { vistos: new Set(vistos), marcarVistos };
}
