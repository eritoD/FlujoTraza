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
  SkuId,
  Solicitud,
  SolicitudId,
  Stock,
} from "@/domain/types";
import { generarIngresos } from "./generarIngresos";
import { generarSolicitudes, generarStock, generarTallas, type EventoNuevo } from "./generarLogistica";
import { CATALOGO, DOTACIONES, GRUPOS, HOY_MOCK, NOMBRES_TECNICOS, PERSONAS, PROYECTOS } from "./maestros";
import { crearAzar, SEMILLA_LOGISTICA } from "./rng";

export class MockStore {
  readonly contexto: Contexto;
  readonly ingresosHechos: Map<IngresoId, IngresoHechos>;
  readonly solicitudesHechos: Map<SolicitudId, SolicitudHechos>;
  readonly stock: Map<SkuId, Stock>;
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
      grupos: GRUPOS,
      personas: PERSONAS,
      catalogo: CATALOGO,
      dotaciones: DOTACIONES,
      feriados: [],
    };

    // Segundo flujo de azar: tallas → solicitudes → stock (el primero lo usa solo generarIngresos).
    const azar = crearAzar(SEMILLA_LOGISTICA);
    const tallas = generarTallas(azar, NOMBRES_TECNICOS.length);
    const hechos = generarIngresos(hoy, (n) => tallas[n]);
    this.ingresosHechos = new Map(hechos.map((h) => [h.id, h]));

    const derivados = new Map(hechos.map((h) => [h.id, derivarIngreso(h, hoy)]));
    const { solicitudes, eventos } = generarSolicitudes(hechos, derivados, azar, hoy);
    this.solicitudesHechos = new Map(solicitudes.map((s) => [s.id, s]));
    for (const e of eventos) this.registrarEvento(e);

    const stock = generarStock(this.solicitudes(), azar, hoy);
    this.stock = new Map(stock.map((s) => [s.skuId, s]));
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
