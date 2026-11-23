/**
 * Sesión local (sin autenticación en esta etapa): rol y persona con la que se opera.
 * Persiste en localStorage ("traza.sesion"). Si el almacenamiento no está disponible, funciona igual en memoria.
 */
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { PersonaId, Rol, Sesion } from "@/domain/types";

const CLAVE = "traza.sesion";
/** Persona de bodega por defecto (Jorge Muñoz en los datos de ejemplo). */
export const PERSONA_LOGISTICA_POR_DEFECTO: PersonaId = "jorge-munoz";

const SESION_INICIAL: Sesion = { rol: "jefatura", personaId: PERSONA_LOGISTICA_POR_DEFECTO };

function leer(): Sesion {
  try {
    const raw = localStorage.getItem(CLAVE);
    if (!raw) return SESION_INICIAL;
    const s = JSON.parse(raw) as Partial<Sesion>;
    return {
      rol: s.rol === "logistica" ? "logistica" : "jefatura",
      personaId: typeof s.personaId === "string" && s.personaId ? s.personaId : SESION_INICIAL.personaId,
    };
  } catch {
    return SESION_INICIAL;
  }
}

function guardar(s: Sesion): void {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(s));
  } catch {
    /* almacenamiento no disponible: la sesión vive solo en memoria */
  }
}

interface SesionValor {
  sesion: Sesion;
  setRol: (rol: Rol) => void;
  setPersona: (personaId: PersonaId) => void;
}

const SesionCtx = createContext<SesionValor | null>(null);

export function SesionProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Sesion>(leer);

  const actualizar = useCallback((cambio: Partial<Sesion>) => {
    setSesion((prev) => {
      const nueva = { ...prev, ...cambio };
      if (nueva.rol === prev.rol && nueva.personaId === prev.personaId) return prev;
      guardar(nueva);
      return nueva;
    });
  }, []);

  const valor = useMemo<SesionValor>(
    () => ({
      sesion,
      setRol: (rol) => actualizar({ rol }),
      setPersona: (personaId) => actualizar({ personaId }),
    }),
    [sesion, actualizar],
  );

  return <SesionCtx.Provider value={valor}>{children}</SesionCtx.Provider>;
}

export function useSesion(): SesionValor {
  const v = useContext(SesionCtx);
  if (!v) throw new Error("useSesion debe usarse dentro de <SesionProvider>.");
  return v;
}

/** Portada de cada rol. */
export function portadaDe(rol: Rol): string {
  return rol === "logistica" ? "/logistica/bandeja" : "/jefatura/resumen";
}
