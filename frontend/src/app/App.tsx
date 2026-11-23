/** Proveedores de la aplicación: datos, servicios, sesión, tooltip, avisos breves y rutas. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { RouterProvider } from "react-router-dom";
import { ToastProvider } from "@/components/Toast";
import { TooltipProvider } from "@/components/Tooltip";
import { ApiProvider } from "@/services/ApiProvider";
import { router } from "./rutas";
import { SesionProvider } from "./SesionContext";
import { TemaProvider } from "./tema";

export function App() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 10_000 },
          mutations: { retry: 0 },
        },
      }),
  );
  return (
    <TemaProvider>
      <QueryClientProvider client={queryClient}>
        <ApiProvider>
          <SesionProvider>
            <TooltipProvider>
              <ToastProvider>
                <RouterProvider router={router} />
              </ToastProvider>
            </TooltipProvider>
          </SesionProvider>
        </ApiProvider>
      </QueryClientProvider>
    </TemaProvider>
  );
}
