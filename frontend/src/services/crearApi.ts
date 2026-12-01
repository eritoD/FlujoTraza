/**
 * Elige la implementación de IngresosApi según VITE_API_MODE:
 * - "mock" (por defecto): datos de ejemplo deterministas en memoria.
 * - "http": backend REST en VITE_API_URL.
 */
import type { IngresosApi } from "./api";
import { crearHttpApi } from "./http/httpApi";
import { crearMockApi } from "./mock/mockApi";

export type ModoApi = "mock" | "http";

export function modoApi(): ModoApi {
  return import.meta.env.VITE_API_MODE === "http" ? "http" : "mock";
}

export function crearApi(): IngresosApi {
  if (modoApi() === "http") {
    const baseUrl = import.meta.env.VITE_API_URL;
    if (!baseUrl) throw new Error("Falta VITE_API_URL para usar VITE_API_MODE=http.");
    return crearHttpApi({ baseUrl });
  }
  const latencia = Number(import.meta.env.VITE_MOCK_LATENCIA_MS ?? 120);
  return crearMockApi({ latenciaMs: Number.isFinite(latencia) ? latencia : 120, demoAcreditacion: true });
}
