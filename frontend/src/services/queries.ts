/**
 * Hooks de datos sobre react-query (ARQUITECTURA.md §7.3). Claves, lecturas, mutaciones e invalidaciones.
 *
 * Cada mutación agrega el personaId de la sesión, escribe la respuesta en ["solicitud", id] e invalida
 * ingresos, solicitudes, catastro, logistica-resumen, avisos y logistica-actividad: eso mantiene
 * sincronizadas la vista de jefatura y la de bodega.
 *
 * v2 (paquete B): hooks de RRHH (crear orden, ficha, cerrar tarea, cancelar) y de Capacitación (sesiones,
 * asistencia, reprogramación). Toda mutación invalida lo derivado de todas las vistas (CLAVES_DERIVADAS);
 * crear un ingreso además invalida el contexto, porque puede agregar un grupo.
 */
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useSesion } from "@/app/SesionContext";
import type { EventoAcreditacion } from "@/domain/acreditacion";
import type { Ingreso, IngresoId, LineaId, SesionCurso, SesionCursoId, SkuId, SolicitudDetalle, SolicitudId } from "@/domain/types";
import type {
  ActualizarItemsInput,
  AjustarStockInput,
  CambiarEstadoInput,
  CambiosFicha,
  CerrarTareaInput,
  ComentarInput,
  CrearSesionInput,
  EntregarLineasInput,
  FiltroActividad,
  FiltroAvisos,
  FiltroCatastro,
  FiltroResumenLogistica,
  FiltroSesiones,
  FiltroSolicitudes,
  ImportarEntregasInput,
  NuevoIngresoInput,
  RegistrarAsistenciaInput,
  ReprogramarCursoInput,
} from "./api";
import { useApi } from "./ApiProvider";
import { modoApi } from "./crearApi";

/* ---------- Claves ---------- */

export const claves = {
  acreditacion: () => ["acreditacion"] as const,
  contexto: () => ["contexto"] as const,
  ingresos: () => ["ingresos"] as const,
  ingreso: (id: IngresoId) => ["ingresos", id] as const,
  solicitudes: (f: FiltroSolicitudes = {}) => ["solicitudes", f] as const,
  solicitud: (id: SolicitudId) => ["solicitud", id] as const,
  catastro: (f: FiltroCatastro = {}) => ["catastro", f] as const,
  resumenLogistica: (f: FiltroResumenLogistica = {}) => ["logistica-resumen", f] as const,
  avisos: (f: FiltroAvisos = {}) => ["avisos", f] as const,
  actividad: (f: FiltroActividad = {}) => ["logistica-actividad", f] as const,
  /* v2 */
  sesiones: (f: FiltroSesiones = {}) => ["sesiones", f] as const,
  sesionCurso: (id: SesionCursoId) => ["sesion-curso", id] as const,
};

/**
 * Prefijos de todo lo que se deriva del estado del servidor (salvo el contexto). Cualquier mutación
 * los invalida: cerrar un contrato cambia la matriz, entregar EPP desbloquea el CAEM práctico, etc.
 */
export const CLAVES_DERIVADAS = [
  "acreditacion",
  "ingresos",
  "solicitudes",
  "solicitud",
  "catastro",
  "logistica-resumen",
  "avisos",
  "logistica-actividad",
  "sesiones",
  "sesion-curso",
] as const;

/** Con backend real, avisos y resumen se refrescan cada 60 s para que la jefatura se entere sin recargar. */
const REFRESCO_AVISOS = modoApi() === "http" ? 60_000 : false;

/* ---------- Lecturas ---------- */

export function useContexto() {
  const api = useApi();
  return useQuery({ queryKey: claves.contexto(), queryFn: () => api.getContexto(), staleTime: Infinity, gcTime: Infinity });
}

export function useAcreditacion() {
  const api = useApi();
  return useQuery({ queryKey: claves.acreditacion(), queryFn: () => api.getAcreditacion() });
}

export function useEventoAcreditacion() {
  const api = useApi();
  const qc = useQueryClient();
  const { sesion } = useSesion();
  return useMutation({
    mutationFn: (evento: EventoAcreditacion) => api.eventoAcreditacion({ ...evento, personaId: sesion.personaId }),
    onSuccess: (datos, evento) => {
      qc.setQueryData(claves.acreditacion(), datos);
      return invalidarTrasMutacion(qc, evento.tipo === "confirmar");
    },
  });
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

/** Invalida todo lo que puede cambiar tras una mutación (de cualquier vista). */
export function invalidarTrasMutacion(qc: QueryClient, conContexto = false): Promise<unknown> {
  const claves: string[] = [...CLAVES_DERIVADAS, ...(conContexto ? ["contexto"] : [])];
  return Promise.all(claves.map((k) => qc.invalidateQueries({ queryKey: [k] })));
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

export function useRegistrarSolicitudSuite() {
  const api = useApi();
  return useMutacionSolicitud<{ id: SolicitudId; lineaId: LineaId }>(({ id, lineaId }, personaId) =>
    api.registrarSolicitudSuite(id, { lineaId, personaId }),
  );
}

export function useImportarEntregas() {
  const api = useApi();
  const qc = useQueryClient();
  const { sesion } = useSesion();
  return useMutation({
    mutationFn: (input: SinActor<ImportarEntregasInput>) => api.importarEntregas({ ...input, personaId: sesion.personaId }),
    onSuccess: (_, input) => input.confirmarFilas ? invalidarTrasMutacion(qc) : undefined,
  });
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

/* ---------- v2: lecturas de Capacitación ---------- */

export function useSesiones(filtro: FiltroSesiones = {}) {
  const api = useApi();
  return useQuery({ queryKey: claves.sesiones(filtro), queryFn: () => api.listSesiones(filtro) });
}

/** Una sesión de curso (no confundir con useSesion de app/SesionContext, que es la sesión del usuario). */
export function useSesionCurso(id: SesionCursoId | null | undefined) {
  const api = useApi();
  return useQuery({ queryKey: claves.sesionCurso(id ?? ""), queryFn: () => api.getSesion(id as SesionCursoId), enabled: Boolean(id) });
}

/* ---------- v2: mutaciones de RRHH ---------- */

/** Mutación que devuelve un ingreso: agrega personaId, guarda ["ingresos", id] e invalida lo derivado. */
function useMutacionIngreso<V>(fn: (vars: V, personaId: string) => Promise<Ingreso>, conContexto = false) {
  const qc = useQueryClient();
  const { sesion } = useSesion();
  return useMutation({
    mutationFn: (vars: V) => fn(vars, sesion.personaId),
    onSuccess: (ingreso) => {
      qc.setQueryData(claves.ingreso(ingreso.id), ingreso);
      return invalidarTrasMutacion(qc, conContexto);
    },
  });
}

/** Crea la orden de ingreso. Devuelve el Ingreso creado (para navegar a /rrhh/personas/:id). */
export function useCrearIngreso() {
  const api = useApi();
  return useMutacionIngreso<NuevoIngresoInput>((input, personaId) => api.crearIngreso({ ...input, personaId }), true);
}

export function useActualizarTecnico() {
  const api = useApi();
  return useMutacionIngreso<{ ingresoId: IngresoId; cambios: CambiosFicha }>(({ ingresoId, cambios }, personaId) =>
    api.actualizarTecnico(ingresoId, { ...cambios, personaId }),
  );
}

export function useCerrarTarea() {
  const api = useApi();
  return useMutacionIngreso<SinActor<CerrarTareaInput>>((input, personaId) => api.cerrarTarea({ ...input, personaId }));
}

export function useRegistrarAltaSistema() {
  const api = useApi();
  return useMutacionIngreso<IngresoId>((ingresoId, personaId) => api.registrarAltaSistema(ingresoId, { personaId }));
}

export function useCancelarIngreso() {
  const api = useApi();
  return useMutacionIngreso<{ ingresoId: IngresoId; motivo: string }>(({ ingresoId, motivo }, personaId) =>
    api.cancelarIngreso(ingresoId, motivo, { personaId }),
  );
}

/* ---------- v2: mutaciones de Capacitación ---------- */

/** Mutación que devuelve una sesión: agrega personaId, guarda ["sesion-curso", id] e invalida lo derivado. */
function useMutacionSesion<V>(fn: (vars: V, personaId: string) => Promise<SesionCurso>) {
  const qc = useQueryClient();
  const { sesion } = useSesion();
  return useMutation({
    mutationFn: (vars: V) => fn(vars, sesion.personaId),
    onSuccess: (s) => {
      qc.setQueryData(claves.sesionCurso(s.id), s);
      return invalidarTrasMutacion(qc);
    },
  });
}

export function useRegistrarAsistencia() {
  const api = useApi();
  return useMutacionSesion<SinActor<RegistrarAsistenciaInput>>((input, personaId) => api.registrarAsistencia({ ...input, personaId }));
}

/** Devuelve la sesión destino. */
export function useReprogramarCurso() {
  const api = useApi();
  return useMutacionSesion<DistributiveOmit<ReprogramarCursoInput, "personaId">>((input, personaId) =>
    api.reprogramarCurso({ ...input, personaId } as ReprogramarCursoInput),
  );
}

export function useCrearSesion() {
  const api = useApi();
  return useMutacionSesion<SinActor<CrearSesionInput>>((input, personaId) => api.crearSesion({ ...input, personaId }));
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
