/**
 * Sesión local (sin autenticación en esta etapa): rol y persona con la que se opera.
 * Persiste en localStorage ("traza.sesion"). Si el almacenamiento no está disponible, funciona igual en memoria.
 *
 * Cada rol recuerda su propia persona ("Operando como"); al cambiar de rol se usa la
 * recordada o, si no hay, la persona por defecto del rol (PERSONA_POR_DEFECTO).
 */
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { PersonaId, Rol, Sesion } from "@/domain/types";

const CLAVE = "traza.sesion";

const ROLES: Rol[] = ["jefatura", "rrhh", "capacitacion", "logistica", "acreditacion", "ti", "flota"];

/** Persona con la que opera cada rol mientras no se elija otra (datos de ejemplo). */
export const PERSONA_POR_DEFECTO: Record<Rol, PersonaId> = {
  jefatura: "jefatura-proyecto",
  rrhh: "daniela-rojas",
  capacitacion: "marcela-fuentes",
  logistica: "jorge-munoz",
  acreditacion: "paula-herrera",
  ti: "felipe-contreras",
  flota: "ricardo-soto",
};

/** Persona de bodega por defecto (Jorge Muñoz en los datos de ejemplo). */
export const PERSONA_LOGISTICA_POR_DEFECTO: PersonaId = PERSONA_POR_DEFECTO.logistica;

interface Guardado {
  rol: Rol;
  /** Persona elegida en cada rol. */
  personas: Partial<Record<Rol, PersonaId>>;
}

const INICIAL: Guardado = { rol: "jefatura", personas: {} };

function esRol(x: unknown): x is Rol {
  return ROLES.includes(x as Rol);
}

function leer(): Guardado {
  try {
    const raw = localStorage.getItem(CLAVE);
    if (!raw) return INICIAL;
    const s = JSON.parse(raw) as { rol?: unknown; personaId?: unknown; personas?: Record<string, unknown> };
    const rol = esRol(s.rol) ? s.rol : "jefatura";
    const personas: Partial<Record<Rol, PersonaId>> = {};
    for (const r of ROLES) {
      const p = s.personas?.[r];
      if (typeof p === "string" && p) personas[r] = p;
    }
    // Formato v1 { rol, personaId }: la persona siempre era la de bodega.
    if (!s.personas && typeof s.personaId === "string" && s.personaId) personas.logistica = s.personaId;
    return { rol, personas };
  } catch {
    return INICIAL;
  }
}

function guardar(g: Guardado): void {
  try {
    const personaId = g.personas[g.rol] ?? PERSONA_POR_DEFECTO[g.rol];
    localStorage.setItem(CLAVE, JSON.stringify({ rol: g.rol, personaId, personas: g.personas }));
  } catch {
    /* almacenamiento no disponible: la sesión vive solo en memoria */
  }
}

interface SesionValor {
  /** Rol activo y persona con la que opera ese rol. */
  sesion: Sesion;
  setRol: (rol: Rol) => void;
  /** Cambia la persona del rol activo. */
  setPersona: (personaId: PersonaId) => void;
}

const SesionCtx = createContext<SesionValor | null>(null);

export function SesionProvider({ children }: { children: ReactNode }) {
  const [g, setG] = useState<Guardado>(leer);

  const actualizar = useCallback((f: (prev: Guardado) => Guardado) => {
    setG((prev) => {
      const nuevo = f(prev);
      if (nuevo === prev) return prev;
      guardar(nuevo);
      return nuevo;
    });
  }, []);

  const setRol = useCallback((rol: Rol) => actualizar((prev) => (prev.rol === rol ? prev : { ...prev, rol })), [actualizar]);
  const setPersona = useCallback(
    (personaId: PersonaId) =>
      actualizar((prev) => (prev.personas[prev.rol] === personaId ? prev : { ...prev, personas: { ...prev.personas, [prev.rol]: personaId } })),
    [actualizar],
  );

  const valor = useMemo<SesionValor>(
    () => ({
      sesion: { rol: g.rol, personaId: g.personas[g.rol] ?? PERSONA_POR_DEFECTO[g.rol] },
      setRol,
      setPersona,
    }),
    [g, setRol, setPersona],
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
  switch (rol) {
    case "logistica":
      return "/logistica/bandeja";
    case "rrhh":
      return "/rrhh/pipeline";
    case "capacitacion":
      return "/capacitacion/agenda";
    case "jefatura":
      return "/jefatura/resumen";
    case "acreditacion":
      return "/acreditacion";
    case "ti":
      return "/ti";
    case "flota":
      return "/flota";
  }
}

/** Rol que corresponde a una ruta; null si la ruta no pertenece a ninguna vista. */
export function rolDeRuta(pathname: string): Rol | null {
  for (const r of ROLES) if (pathname === `/${r}` || pathname.startsWith(`/${r}/`)) return r;
  return null;
}
