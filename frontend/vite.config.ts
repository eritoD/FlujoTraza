/// <reference types="vitest/config" />
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Configuración de Vite y Vitest. El alias "@" apunta a src/.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    // Solo se prueban la lógica de dominio y el mock (sin DOM).
    environment: "node",
    include: ["src/**/__tests__/**/*.test.ts"],
    env: { VITE_MOCK_LATENCIA_MS: "0" },
  },
});
