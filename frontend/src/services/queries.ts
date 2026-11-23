/**
 * Hooks de datos sobre react-query (ARQUITECTURA.md §7.3). Claves, lecturas, mutaciones e invalidaciones.
 *
 * Cada mutación agrega el personaId de la sesión, escribe la respuesta en ["solicitud", id] e invalida
 * ingresos, solicitudes, catastro, logistica-resumen, avisos y logistica-actividad: eso mantiene
 * sincronizadas la vista de jefatura y la de bodega.
 */
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useSesion } from "@/app/SesionContext";
import type { IngresoId, SkuId, SolicitudDetalle, SolicitudId } from "@/domain/types";
import type {
  ActualizarItemsInput,
  AjustarStockInput,
  CambiarEstadoInput,
  ComentarInput,
  EntregarLineasInput,
  FiltroActividad,
  FiltroAvisos,
  FiltroCatastro,
  FiltroResumenLogistica,
  FiltroSolicitudes,
} from "./api";
import { useApi } from "./ApiProvider";
import { modoApi } from "./crearApi";

/* ---------- Claves ---------- */

export const claves = {
  contexto: () => ["contexto"] as const,
  ingresos: () => ["ingresos"] as const,
  ingreso: (id: IngresoId) => ["ingresos", id] as const,
  solicitudes: (f: FiltroSolicitudes = {}) => ["solicitudes", f] as const,
  solicitud: (id: SolicitudId) => ["solicitud", id] as const,
  catastro: (f: FiltroCatastro = {}) => ["catastro", f] as const,
  resumenLogistica: (f: FiltroResumenLogistica = {}) => ["logistica-resumen", f] as const,
  avisos: (f: FiltroAvisos = {}) => ["avisos", f] as const,
  actividad: (f: FiltroActividad = {}) => ["logistica-actividad", f] as const,
};

/** Con backend real, avisos y resumen se refrescan cada 60 s para que la jefatura se entere sin recargar. */
const REFRESCO_AVISOS = modoApi() === "http" ? 60_000 : false;

/* ---------- Lecturas ---------- */

export function useContexto() {
  const api = useApi();
  return useQuery({ queryKey: claves.contexto(), queryFn: () => api.getContexto(), staleTime: Infinity, gcTime: Infinity });
}

export function useIngresos() {
  const api = useApi();
  return useQuery({ queryKey: claves.ingresos(), queryFn: () => api.listIngresos() });
}

export function useIngreso(id: IngresoId | null | undefined) {
  const api = useApi();
  return useQuery({ queryKey: claves.ingreso(id ?? ""), queryFn: () => api.getIngreso(id as IngresoId), enabled: Boolean(id) });
}

export function useSolicitudes(filtro: FiltroSolicitudes = {}) {
  const api = useApi();
  return useQuery({ queryKey: claves.solicitudes(filtro), queryFn: () => api.listSolicitudes(filtro) });
}

export function useSolicitud(id: SolicitudId | null | undefined) {
  const api = useApi();
  return useQuery({ queryKey: claves.solicitud(id ?? ""), queryFn: () => api.getSolicitud(id as SolicitudId), enabled: Boolean(id) });
}

export function useCatastro(filtro: FiltroCatastro = {}) {
  const api = useApi();
  return useQuery({ queryKey: claves.catastro(filtro), queryFn: () => api.getCatastro(filtro) });
}

export function useResumenLogistica(filtro: FiltroResumenLogistica = {}) {
  const api = useApi();
  return useQuery({
    queryKey: claves.resumenLogistica(filtro),
    queryFn: () => api.getResumenLogistica(filtro),
    refetchInterval: REFRESCO_AVISOS,
  });
}

export function useAvisos(filtro: FiltroAvisos = {}) {
  const api = useApi();
  return useQuery({ queryKey: claves.avisos(filtro), queryFn: () => api.listAvisos(filtro), refetchInterval: REFRESCO_AVISOS });
}

export function useActividadLogistica(filtro: FiltroActividad = {}) {
  const api = useApi();
  return useQuery({ queryKey: claves.actividad(filtro), queryFn: () => api.listActividadLogistica(filtro) });
}

/* ---------- Mutaciones ---------- */

/** Invalida todo lo que puede cambiar tras una acción de bodega. */
export function invalidarTrasMutacion(qc: QueryClient): Promise<unknown> {
  return Promise.all(
    ["ingresos", "solicitudes", "solicitud", "catastro", "logistica-resumen", "avisos", "logistica-actividad"].map((k) =>
      qc.invalidateQueries({ queryKey: [k] }),
    ),
  );
}

/** Mutación sobre una solicitud: agrega personaId, guarda el detalle devuelto e invalida. */
function useMutacionSolicitud<V extends { id: SolicitudId }>(
  fn: (vars: V, personaId: string) => Promise<SolicitudDetalle>,
) {
  const qc = useQueryClient();
  const { sesion } = useSesion();
  return useMutation({
    mutationFn: (vars: V) => fn(vars, sesion.personaId),
    onSuccess: (detalle) => {
      qc.setQueryData(claves.solicitud(detalle.id), detalle);
      return invalidarTrasMutacion(qc);
    },
  });
}

type SinActor<T> = Omit<T, "personaId">;

export function useTomarSolicitud() {
  const api = useApi();
  return useMutacionSolicitud<{ id: SolicitudId }>(({ id }, personaId) => api.tomarSolicitud(id, { personaId }));
}

export function useLiberarSolicitud() {
  const api = useApi();
  return useMutacionSolicitud<{ id: SolicitudId }>(({ id }, personaId) => api.liberarSolicitud(id, { personaId }));
}

export function useCambiarEstadoSolicitud() {
  const api = useApi();
  return useMutacionSolicitud<{ id: SolicitudId } & SinActor<CambiarEstadoInput>>(({ id, ...input }, personaId) =>
    api.cambiarEstadoSolicitud(id, { ...input, personaId }),
  );
}

export function useActualizarItems() {
  const api = useApi();
  return useMutacionSolicitud<{ id: SolicitudId } & SinActor<ActualizarItemsInput>>(({ id, ...input }, personaId) =>
    api.actualizarItems(id, { ...input, personaId }),
  );
}

export function useEntregarLineas() {
  const api = useApi();
  return useMutacionSolicitud<{ id: SolicitudId } & SinActor<EntregarLineasInput>>(({ id, ...input }, personaId) =>
    api.entregarLineas(id, { ...input, personaId }),
  );
}

export function useComentarSolicitud() {
  const api = useApi();
  return useMutacionSolicitud<{ id: SolicitudId } & SinActor<ComentarInput>>(({ id, ...input }, personaId) =>
    api.comentarSolicitud(id, { ...input, personaId }),
  );
}

export function useAjustarStock() {
  const api = useApi();
  const qc = useQueryClient();
  const { sesion } = useSesion();
  return useMutation({
    mutationFn: ({ skuId, ...input }: { skuId: SkuId } & SinActor<AjustarStockInput>) =>
      api.ajustarStock(skuId, { ...input, personaId: sesion.personaId }),
    onSuccess: () => invalidarTrasMutacion(qc),
  });
}
