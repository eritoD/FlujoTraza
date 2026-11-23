/**
 * Estado mutable en memoria del mock. Guarda solo hechos (fechas de cierre, estados de solicitud,
 * ítems, stock, bitácora) y recalcula los derivados en cada lectura con las funciones de domain/.
 * Las mutaciones se pierden al recargar la página.
 */
import { AREAS, ESTADOS_INGRESO, TAREAS } from "@/domain/constantes";
import { derivarIngreso, type IngresoHechos } from "@/domain/reglasIngreso";
import { derivarSolicitud, type SolicitudHechos } from "@/domain/solicitudes";
import type {
  Contexto,
  EventoSolicitud,
  ISODate,
  Ingreso,
  IngresoId,
  SesionCurso,
  SesionCursoId,
  SkuId,
  Solicitud,
  SolicitudId,
  Stock,
} from "@/domain/types";
import { generarIngresos } from "./generarIngresos";
import { generarSesiones } from "./generarCapacitacion";
import { generarSolicitudes, generarStock, generarTallas, type EventoNuevo } from "./generarLogistica";
import { completarFichas } from "./generarPersonas";
import { CATALOGO, DOTACIONES, GRUPOS, HOY_MOCK, NOMBRES_TECNICOS, PERSONAS, PROYECTOS } from "./maestros";
import { crearAzar, SEMILLA_CAPACITACION, SEMILLA_LOGISTICA, SEMILLA_PERSONAS } from "./rng";

export class MockStore {
  readonly contexto: Contexto;
  readonly ingresosHechos: Map<IngresoId, IngresoHechos>;
  readonly solicitudesHechos: Map<SolicitudId, SolicitudHechos>;
  readonly stock: Map<SkuId, Stock>;
  /** v2: sesiones de curso con TODAS sus asistencias (también las de ingresos cancelados). */
  readonly sesionesHechos: Map<SesionCursoId, SesionCurso>;
  readonly eventos: EventoSolicitud[] = [];
  private secuenciaEventos = 0;

  constructor(hoy: ISODate = HOY_MOCK) {
    this.contexto = {
      hoy,
      datosDeEjemplo: true,
      areas: AREAS,
      tareas: TAREAS,
      estadosIngreso: ESTADOS_INGRESO,
      proyectos: PROYECTOS,
      // Copia: crearIngreso puede agregar grupos y no debe tocar el maestro compartido.
      grupos: GRUPOS.map((g) => ({ ...g })),
      personas: PERSONAS,
      catalogo: CATALOGO,
      dotaciones: DOTACIONES,
      feriados: [],
    };

    // Segundo flujo de azar: tallas → solicitudes → stock (el primero lo usa solo generarIngresos).
    const azar = crearAzar(SEMILLA_LOGISTICA);
    const tallas = generarTallas(azar, NOMBRES_TECNICOS.length);
    const hechos = generarIngresos(hoy, (n) => tallas[n]);
    // Tercer flujo (v2): ficha de RRHH. No toca tallas, cargo ni proyecto.
    completarFichas(hechos, crearAzar(SEMILLA_PERSONAS), hoy);
    this.ingresosHechos = new Map(hechos.map((h) => [h.id, h]));

    const derivados = new Map(hechos.map((h) => [h.id, derivarIngreso(h, hoy)]));
    const { solicitudes, eventos } = generarSolicitudes(hechos, derivados, azar, hoy);
    this.solicitudesHechos = new Map(solicitudes.map((s) => [s.id, s]));
    for (const e of eventos) this.registrarEvento(e);

    const stock = generarStock(this.solicitudes(), azar, hoy);
    this.stock = new Map(stock.map((s) => [s.skuId, s]));

    // Cuarto flujo (v2): sesiones de curso coherentes con las tareas.
    const sesiones = generarSesiones(this.ingresos(), this.contexto.grupos, crearAzar(SEMILLA_CAPACITACION), hoy);
    this.sesionesHechos = new Map(sesiones.map((s) => [s.id, s]));
  }

  get hoy(): ISODate {
    return this.contexto.hoy;
  }

  /* ---------- Lecturas derivadas ---------- */

  ingresos(): Ingreso[] {
    return [...this.ingresosHechos.values()].map((h) => derivarIngreso(h, this.hoy, this.contexto.feriados));
  }

  ingresosPorId(): Map<IngresoId, Ingreso> {
    return new Map(this.ingresos().map((i) => [i.id, i]));
  }

  solicitudes(ingresos: Map<IngresoId, Ingreso> = this.ingresosPorId()): Solicitud[] {
    return [...this.solicitudesHechos.values()].map((h) =>
      derivarSolicitud(h, ingresos, this.hoy, this.contexto.feriados),
    );
  }

  solicitud(id: SolicitudId): Solicitud | undefined {
    const h = this.solicitudesHechos.get(id);
    return h ? derivarSolicitud(h, this.ingresosPorId(), this.hoy, this.contexto.feriados) : undefined;
  }

  /** Sesiones sin las asistencias de ingresos cancelados. */
  sesiones(): SesionCurso[] {
    const cancelados = new Set([...this.ingresosHechos.values()].filter((h) => h.cancelado).map((h) => h.id));
    return [...this.sesionesHechos.values()].map((s) => ({
      ...s,
      inscritos: s.inscritos.filter((a) => !cancelados.has(a.ingresoId)).map((a) => ({ ...a })),
    }));
  }

  sesion(id: SesionCursoId): SesionCurso | undefined {
    return this.sesiones().find((s) => s.id === id);
  }

  historial(id: SolicitudId): EventoSolicitud[] {
    return this.eventos.filter((e) => e.solicitudId === id).sort(compararEventosDesc);
  }

  /* ---------- Bitácora ---------- */

  registrarEvento(e: EventoNuevo): EventoSolicitud {
    this.secuenciaEventos++;
    const evento: EventoSolicitud = { id: `ev-${String(this.secuenciaEventos).padStart(5, "0")}`, ...e };
    this.eventos.push(evento);
    return evento;
  }
}

/** Del más reciente al más antiguo; a igual instante, el registrado después primero. */
export function compararEventosDesc(a: EventoSolicitud, b: EventoSolicitud): number {
  return b.fecha.localeCompare(a.fecha) || b.id.localeCompare(a.id);
}

export function crearStore(hoy: ISODate = HOY_MOCK): MockStore {
  return new MockStore(hoy);
}
