/** Aviso breve en la parte inferior (.toast del prototipo). Proveedor + useToast(). */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

type MostrarToast = (mensaje: string) => void;

const ToastCtx = createContext<MostrarToast | null>(null);

const DURACION_MS = 2200;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [mensaje, setMensaje] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const mostrar = useCallback<MostrarToast>((m) => {
    setMensaje(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMensaje(null), DURACION_MS);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <ToastCtx.Provider value={mostrar}>
      {children}
      <div className="toast" hidden={mensaje === null} role="status" aria-live="polite">
        {mensaje}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast(): MostrarToast {
  const t = useContext(ToastCtx);
  if (!t) throw new Error("useToast debe usarse dentro de <ToastProvider>.");
  return t;
}
