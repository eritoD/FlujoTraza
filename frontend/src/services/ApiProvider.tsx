/**
 * Contexto con la implementación activa de IngresosApi. Las páginas no lo usan directo:
 * usan los hooks de services/queries.ts.
 */
import { createContext, useContext, useState, type ReactNode } from "react";
import type { IngresosApi } from "./api";
import { crearApi } from "./crearApi";

const ApiContext = createContext<IngresosApi | null>(null);

export function ApiProvider({ api, children }: { api?: IngresosApi; children: ReactNode }) {
  const [activa] = useState<IngresosApi>(() => api ?? crearApi());
  return <ApiContext.Provider value={activa}>{children}</ApiContext.Provider>;
}

export function useApi(): IngresosApi {
  const api = useContext(ApiContext);
  if (!api) throw new Error("useApi debe usarse dentro de <ApiProvider>.");
  return api;
}
