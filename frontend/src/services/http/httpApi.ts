/**
 * Implementación REST de IngresosApi según ARQUITECTURA.md §7.2.
 * Esqueleto completo, aún sin probar contra un backend real.
 *
 * - Base: VITE_API_URL (p. ej. "https://intranet/api/v1").
 * - Filtros como parámetros de consulta con el mismo nombre que en los tipos Filtro*; listas separadas por coma.
 * - Errores: código HTTP + { codigo, mensaje, detalle? } → ApiError. Fallo de red → ApiError("red").
 * - v2: endpoints de RRHH y Capacitación (PLAN-V2.md, "Contrato publicado").
 */
import type {
  Aviso,
  Catastro,
  Contexto,
  EventoSolicitud,
  Ingreso,
  ResumenLogistica,
  SesionCurso,
  Solicitud,
  SolicitudDetalle,
  Stock,
} from "@/domain/types";
import { ApiError, type ApiErrorCodigo, type IngresosApi } from "../api";

type Parametros = Record<string, string | number | boolean | string[] | undefined | null>;

const CODIGOS: ApiErrorCodigo[] = [
  "no_encontrado", "transicion_invalida", "conflicto", "linea_bloqueada", "stock_insuficiente", "tarea_bloqueada",
  "validacion", "red",
];

function codigoPorEstado(status: number): ApiErrorCodigo {
  if (status === 404) return "no_encontrado";
  if (status === 409) return "conflicto";
  if (status === 422 || status === 400) return "validacion";
  return "red";
}

function consulta(p: Parametros = {}): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) {
    if (v === undefined || v === null || v === "" || v === false) continue;
    if (Array.isArray(v)) {
      if (v.length) q.set(k, v.join(","));
    } else q.set(k, String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : "";
}

export interface OpcionesHttp {
  /** Base del backend, sin barra final. */
  baseUrl: string;
  /** Cabeceras adicionales (p. ej. autorización) por solicitud. */
  cabeceras?: () => Record<string, string>;
}

export function crearHttpApi({ baseUrl, cabeceras }: OpcionesHttp): IngresosApi {
  const base = baseUrl.replace(/\/+$/, "");

  async function pedir<T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
    let r: Response;
    try {
      r = await fetch(base + ruta, {
        method: metodo,
        headers: {
          Accept: "application/json",
          ...(cuerpo !== undefined ? { "Content-Type": "application/json" } : {}),
          ...(cabeceras?.() ?? {}),
        },
        body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
      });
    } catch (e) {
      throw new ApiError("red", "No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo.", {
        causa: String(e),
      });
    }
    if (!r.ok) {
      let datos: { codigo?: string; mensaje?: string; detalle?: Record<string, unknown> } = {};
      try {
        datos = await r.json();
      } catch {
        /* cuerpo vacío o no JSON */
      }
      const codigo = CODIGOS.includes(datos.codigo as ApiErrorCodigo)
        ? (datos.codigo as ApiErrorCodigo)
        : codigoPorEstado(r.status);
      throw new ApiError(codigo, datos.mensaje ?? `El servidor respondió con error ${r.status}.`, {
        ...(datos.detalle ?? {}),
        status: r.status,
      });
    }
    if (r.status === 204) return undefined as T;
    return (await r.json()) as T;
  }

  const id = encodeURIComponent;

  return {
    getContexto: () => pedir<Contexto>("GET", "/contexto"),
    getAcreditacion: () => pedir("GET", "/acreditacion"),
    eventoAcreditacion: (evento) => pedir("POST", "/acreditacion/eventos", evento),
    listIngresos: (f = {}) => pedir<Ingreso[]>("GET", "/ingresos" + consulta({ ...f })),
    getIngreso: (i) => pedir<Ingreso>("GET", `/ingresos/${id(i)}`),

    listSolicitudes: (f = {}) => pedir<Solicitud[]>("GET", "/logistica/solicitudes" + consulta({ ...f })),
    getSolicitud: (s) => pedir<SolicitudDetalle>("GET", `/logistica/solicitudes/${id(s)}`),
    tomarSolicitud: (s, input) => pedir<SolicitudDetalle>("POST", `/logistica/solicitudes/${id(s)}/tomar`, input),
    liberarSolicitud: (s, input) => pedir<SolicitudDetalle>("POST", `/logistica/solicitudes/${id(s)}/liberar`, input),
    cambiarEstadoSolicitud: (s, input) => pedir<SolicitudDetalle>("POST", `/logistica/solicitudes/${id(s)}/estado`, input),
    actualizarItems: (s, input) => pedir<SolicitudDetalle>("PATCH", `/logistica/solicitudes/${id(s)}/items`, input),
    entregarLineas: (s, input) => pedir<SolicitudDetalle>("POST", `/logistica/solicitudes/${id(s)}/entregas`, input),
    registrarSolicitudSuite: (s, input) => pedir("POST", `/logistica/solicitudes/${id(s)}/suite/registro`, input),
    registrarAltaSistema: (i, input) => pedir("POST", `/ingresos/${id(i)}/alta-sistema`, input),
    importarEntregas: (input) => pedir("POST", "/logistica/importar-entregas", input),
    comentarSolicitud: (s, input) => pedir<SolicitudDetalle>("POST", `/logistica/solicitudes/${id(s)}/comentarios`, input),

    getCatastro: (f = {}) => pedir<Catastro>("GET", "/logistica/catastro" + consulta({ ...f })),
    ajustarStock: (sku, input) => pedir<Stock>("PATCH", `/logistica/stock/${id(sku)}`, input),

    getResumenLogistica: (f = {}) => pedir<ResumenLogistica>("GET", "/logistica/resumen" + consulta({ ...f })),
    listAvisos: (f = {}) => pedir<Aviso[]>("GET", "/avisos" + consulta({ ...f })),
    listActividadLogistica: (f = {}) => pedir<EventoSolicitud[]>("GET", "/logistica/actividad" + consulta({ ...f })),

    // v2: RRHH
    crearIngreso: (input) => pedir<Ingreso>("POST", "/ingresos", input),
    actualizarTecnico: (i, input) => pedir<Ingreso>("PATCH", `/ingresos/${id(i)}/tecnico`, input),
    cerrarTarea: ({ ingresoId, tareaDefId, ...cuerpo }) =>
      pedir<Ingreso>("POST", `/ingresos/${id(ingresoId)}/tareas/${id(tareaDefId)}/cierre`, cuerpo),
    cancelarIngreso: (i, motivo, actor) => pedir<Ingreso>("POST", `/ingresos/${id(i)}/cancelacion`, { ...actor, motivo }),

    // v2: Capacitación
    listSesiones: (f = {}) => pedir<SesionCurso[]>("GET", "/capacitacion/sesiones" + consulta({ ...f })),
    getSesion: (s) => pedir<SesionCurso>("GET", `/capacitacion/sesiones/${id(s)}`),
    registrarAsistencia: ({ sesionId, ingresoId, ...cuerpo }) =>
      pedir<SesionCurso>("PUT", `/capacitacion/sesiones/${id(sesionId)}/asistencia/${id(ingresoId)}`, cuerpo),
    reprogramarCurso: (input) => pedir<SesionCurso>("POST", "/capacitacion/reprogramaciones", input),
    crearSesion: (input) => pedir<SesionCurso>("POST", "/capacitacion/sesiones", input),
  };
}
