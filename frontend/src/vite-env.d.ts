/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "mock" (por defecto) o "http". */
  readonly VITE_API_MODE?: string;
  /** Base del backend REST, p. ej. "https://intranet/api/v1". */
  readonly VITE_API_URL?: string;
  /** Latencia simulada del mock en milisegundos (por defecto 120). */
  readonly VITE_MOCK_LATENCIA_MS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
