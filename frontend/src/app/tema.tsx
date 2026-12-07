/**
 * Tema claro / oscuro (DISENO-VISUAL.md, rev. 3).
 *
 * - <TemaProvider>: lee y guarda la preferencia en localStorage (`traza.tema` = "sistema" | "claro" |
 *   "oscuro", con try/catch: sin preferencia o sin almacenamiento se usa "claro") y la aplica como `data-theme` en
 *   <html>. "sistema" quita el atributo y deja que mande `prefers-color-scheme` (ver tokens.css).
 * - <SelectorTema>: control segmentado compacto de 3 opciones con íconos (radiogroup accesible,
 *   flechas para moverse). Debe ir dentro de <TemaProvider>.
 *
 * Este archivo no monta nada: el orquestador decide dónde va cada pieza.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export type PreferenciaTema = "sistema" | "claro" | "oscuro";

const CLAVE = "traza.tema";
const OPCIONES: readonly PreferenciaTema[] = ["sistema", "claro", "oscuro"];
const ETIQUETA: Record<PreferenciaTema, string> = { sistema: "Según el sistema", claro: "Claro", oscuro: "Oscuro" };

function leer(): PreferenciaTema {
  try {
    const v = window.localStorage.getItem(CLAVE);
    return v === "claro" || v === "oscuro" || v === "sistema" ? v : "claro";
  } catch {
    return "claro";
  }
}

function guardar(v: PreferenciaTema) {
  try {
    window.localStorage.setItem(CLAVE, v);
  } catch {
    /* sin almacenamiento: la preferencia dura lo que la pestaña */
  }
}

/** Aplica la preferencia en <html>: data-theme="light" | "dark", o sin atributo para "sistema". */
export function aplicarTema(v: PreferenciaTema) {
  const raiz = document.documentElement;
  if (v === "sistema") raiz.removeAttribute("data-theme");
  else raiz.setAttribute("data-theme", v === "oscuro" ? "dark" : "light");
}

interface TemaCtx {
  tema: PreferenciaTema;
  setTema: (v: PreferenciaTema) => void;
}

const Ctx = createContext<TemaCtx | null>(null);

export function TemaProvider({ children }: { children: ReactNode }) {
  const [tema, setEstado] = useState<PreferenciaTema>(leer);

  useEffect(() => {
    aplicarTema(tema);
  }, [tema]);

  const setTema = useCallback((v: PreferenciaTema) => {
    guardar(v);
    setEstado(v);
  }, []);

  const valor = useMemo(() => ({ tema, setTema }), [tema, setTema]);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useTema(): TemaCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useTema debe usarse dentro de <TemaProvider>");
  return c;
}

/** Control segmentado Sistema · Claro · Oscuro (solo íconos; nombre accesible en cada opción). */
export function SelectorTema({ className }: { className?: string }) {
  const { tema, setTema } = useTema();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const alTeclear = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    let j = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") j = (i + 1) % OPCIONES.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") j = (i - 1 + OPCIONES.length) % OPCIONES.length;
    else if (e.key === "Home") j = 0;
    else if (e.key === "End") j = OPCIONES.length - 1;
    if (j < 0) return;
    e.preventDefault();
    setTema(OPCIONES[j]);
    refs.current[j]?.focus();
  };

  return (
    <div role="radiogroup" aria-label="Tema" className={["selector-tema", className].filter(Boolean).join(" ")}>
      {OPCIONES.map((op, i) => {
        const activo = tema === op;
        return (
          <button
            key={op}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={activo}
            aria-label={ETIQUETA[op]}
            title={ETIQUETA[op]}
            tabIndex={activo ? 0 : -1}
            onClick={() => setTema(op)}
            onKeyDown={(e) => alTeclear(e, i)}
          >
            <IconoTema tipo={op} />
          </button>
        );
      })}
    </div>
  );
}

function IconoTema({ tipo }: { tipo: PreferenciaTema }) {
  const comun = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      {tipo === "sistema" ? (
        <>
          <rect x="2" y="2.75" width="12" height="8.5" rx="1.5" {...comun} />
          <path d="M5.5 13.5h5M8 11.25v2.25" {...comun} />
        </>
      ) : tipo === "claro" ? (
        <>
          <circle cx="8" cy="8" r="2.75" {...comun} />
          <path d="M8 1.75v1.5M8 12.75v1.5M1.75 8h1.5M12.75 8h1.5M3.6 3.6l1.05 1.05M11.35 11.35l1.05 1.05M3.6 12.4l1.05-1.05M11.35 4.65l1.05-1.05" {...comun} />
        </>
      ) : (
        <path d="M13.25 9.6A5.5 5.5 0 0 1 6.4 2.75a5.5 5.5 0 1 0 6.85 6.85Z" {...comun} />
      )}
    </svg>
  );
}
