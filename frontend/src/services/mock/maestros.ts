/**
 * Datos maestros del mock: proyectos, personas, grupos, catálogo y dotaciones.
 * Los de ingresos (nombres, grupos, perfiles de cumplimiento) son los del prototipo;
 * los de Logística son de ejemplo (ARQUITECTURA.md §4.3, a validar con las áreas).
 */
import { crearFecha } from "@/domain/fechas";
import type {
  AreaId,
  Cargo,
  Grupo,
  ISODate,
  ItemCatalogo,
  Persona,
  PersonaId,
  PlantillaDotacion,
  Proyecto,
  ProyectoId,
} from "@/domain/types";

/** Fecha de corte del prototipo. */
export const HOY_MOCK: ISODate = "2026-11-12";

/* ---------- Personas ---------- */

export const PERSONAS: Persona[] = [
  { id: "daniela-rojas", nombre: "Daniela Rojas", areaId: "rrhh" },
  { id: "constanza-pino", nombre: "Constanza Pino", areaId: "rrhh" },
  { id: "gabriel-ortiz", nombre: "Gabriel Ortiz", areaId: "rrhh" },
  { id: "jefatura-proyecto", nombre: "Jefatura de proyecto", areaId: "proyectos", generica: true },
  { id: "carolina-mendez", nombre: "Carolina Méndez", areaId: "proyectos" },
  { id: "rodrigo-salazar", nombre: "Rodrigo Salazar", areaId: "proyectos" },
  { id: "patricia-olguin", nombre: "Patricia Olguín", areaId: "proyectos" },
  { id: "marcela-fuentes", nombre: "Marcela Fuentes", areaId: "capacitacion" },
  { id: "tomas-aguilera", nombre: "Tomás Aguilera", areaId: "capacitacion" },
  { id: "javiera-nunez", nombre: "Javiera Núñez", areaId: "capacitacion" },
  { id: "jorge-munoz", nombre: "Jorge Muñoz", areaId: "logistica" },
  { id: "camila-vera", nombre: "Camila Vera", areaId: "logistica" },
  { id: "felipe-contreras", nombre: "Felipe Contreras", areaId: "ti" },
  { id: "ricardo-soto", nombre: "Ricardo Soto", areaId: "flota" },
  { id: "andres-pizarro", nombre: "Andrés Pizarro", areaId: "flota" },
  { id: "paula-herrera", nombre: "Paula Herrera", areaId: "acreditacion" },
];

/** Relator interno de Inducción Fácil y CAEM práctico; encargados (persona a cargo) que se turnan por grupo. */
export const RELATOR_MOCK: PersonaId = "tomas-aguilera";
export const ENCARGADOS_MOCK: PersonaId[] = ["marcela-fuentes", "javiera-nunez"];

/* ---------- Proyectos (mismo orden que PROJECTS del prototipo: afecta al azar) ---------- */

export const PROYECTOS: Proyecto[] = [
  { id: "ftth-norte", nombre: "FTTH Región Norte", jefaturaId: "carolina-mendez", bodegaResponsableId: "jorge-munoz" },
  { id: "hfc-centro", nombre: "Mantención HFC Centro", jefaturaId: "rodrigo-salazar", bodegaResponsableId: "jorge-munoz" },
  { id: "hogar-sur", nombre: "Instalaciones Hogar Sur", jefaturaId: "patricia-olguin", bodegaResponsableId: "camila-vera" },
];

/** Mismo orden que CARGOS del prototipo. */
export const CARGOS: Cargo[] = ["Técnico instalador", "Técnico de mantención", "Técnico fusionador"];

/** Responsable de cada área según proyecto (RESP del prototipo). */
export function responsableDe(areaId: AreaId, proyectoId: ProyectoId): PersonaId {
  switch (areaId) {
    case "rrhh":
      return "daniela-rojas";
    case "proyectos":
      return "jefatura-proyecto";
    case "capacitacion":
      return "marcela-fuentes";
    case "logistica":
      return proyectoId === "hogar-sur" ? "camila-vera" : "jorge-munoz";
    case "ti":
      return "felipe-contreras";
    case "flota":
      return proyectoId === "ftth-norte" ? "ricardo-soto" : "andres-pizarro";
    case "acreditacion":
      return "paula-herrera";
  }
}

/** Probabilidad de cerrar a tiempo y atraso máximo en días hábiles (PROFILE del prototipo). */
export const PERFIL_AREA: Record<AreaId, [number, number]> = {
  rrhh: [0.95, 2],
  proyectos: [0.9, 2],
  capacitacion: [0.97, 1],
  logistica: [0.76, 6],
  ti: [0.88, 3],
  flota: [0.72, 5],
  acreditacion: [0.7, 6],
};

/* ---------- Técnicos y grupos (NAMES y COHORTS del prototipo) ---------- */

export const NOMBRES_TECNICOS = [
  "Matías Araya", "Sebastián Cortés", "Nicolás Reyes", "Benjamín Tapia", "Cristóbal Gómez", "Diego Vásquez",
  "Felipe Navarro", "Tomás Silva", "Ignacio Morales", "Joaquín Castillo", "Vicente Rojas", "Martín Espinoza",
  "Rodrigo Carrasco", "Javier Sepúlveda", "Gonzalo Díaz", "Francisco Muñoz", "Esteban Valenzuela", "Camilo Figueroa",
  "Luis Pérez", "Bastián Torres", "Héctor Leiva", "Pablo Gutiérrez", "Mauricio Jara", "Álvaro Salinas",
  "Daniel Fuentes", "Kevin Bravo", "Alexis Riquelme", "Claudio Olivares", "Fernanda Lagos", "Valentina Soto",
  "Carlos Ibáñez", "Marco Cáceres", "Sergio Alarcón", "Patricio Vera", "Eduardo Hidalgo", "Simón Bustos",
  "Raúl Paredes",
];

/** [año, mes (1–12), día, técnicos]. */
const COHORTES: [number, number, number, number][] = [
  [2026, 10, 12, 4],
  [2026, 10, 19, 5],
  [2026, 10, 26, 6],
  [2026, 11, 2, 5],
  [2026, 11, 9, 7],
  [2026, 11, 16, 6],
  [2026, 11, 23, 4],
];

const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export interface GrupoMock extends Grupo {
  /** Técnicos que ingresan en el grupo. */
  n: number;
}

export const GRUPOS_MOCK: GrupoMock[] = COHORTES.map(([y, m, d, n]) => ({
  id: `g${m}-${d}`,
  nombre: `Ingreso ${d} ${MES[m - 1]}`,
  diaD: crearFecha(y, m, d),
  n,
}));

export const GRUPOS: Grupo[] = GRUPOS_MOCK.map(({ id, nombre, diaD }) => ({ id, nombre, diaD }));

/** Caso cancelado del prototipo: tercer técnico del sexto grupo (Valentina Soto). */
export const CANCELADO = { grupoIndice: 5, tecnicoIndice: 2, motivo: "Desiste antes de la firma de contrato" };

/* ---------- Catálogo y dotación (ejemplo) ---------- */

export const TALLAS_CALZADO = [38, 39, 40, 41, 42, 43, 44, 45];
export const TALLAS_ROPA = ["S", "M", "L", "XL"] as const;

export const CATALOGO: ItemCatalogo[] = [
  { id: "casco", nombre: "Casco de seguridad", categoria: "epp", tipoTalla: "ninguna", unidad: "unidad", controlaStock: true },
  { id: "zapatos-seguridad", nombre: "Zapatos de seguridad", categoria: "epp", tipoTalla: "calzado", unidad: "par", controlaStock: true },
  { id: "chaleco-reflectante", nombre: "Chaleco reflectante", categoria: "epp", tipoTalla: "ropa", unidad: "unidad", controlaStock: true },
  { id: "ropa-trabajo", nombre: "Ropa de trabajo (conjunto)", categoria: "epp", tipoTalla: "ropa", unidad: "conjunto", controlaStock: true },
  { id: "guantes", nombre: "Guantes de trabajo", categoria: "epp", tipoTalla: "ninguna", unidad: "par", controlaStock: true },
  { id: "lentes", nombre: "Lentes de seguridad", categoria: "epp", tipoTalla: "ninguna", unidad: "unidad", controlaStock: true },
  { id: "arnes", nombre: "Arnés de seguridad con cabo de vida", categoria: "epp", tipoTalla: "ninguna", unidad: "unidad", controlaStock: true },
  { id: "set-herramientas", nombre: "Set de herramientas manuales", categoria: "herramienta", tipoTalla: "ninguna", unidad: "set", controlaStock: true },
  { id: "escalera", nombre: "Escalera telescópica", categoria: "herramienta", tipoTalla: "ninguna", unidad: "unidad", controlaStock: true },
  { id: "medidor-optico", nombre: "Medidor de potencia óptica", categoria: "herramienta", tipoTalla: "ninguna", unidad: "unidad", controlaStock: true },
  { id: "medidor-hfc", nombre: "Medidor de señal HFC", categoria: "herramienta", tipoTalla: "ninguna", unidad: "unidad", controlaStock: true },
  { id: "fusionadora", nombre: "Fusionadora de fibra", categoria: "herramienta", tipoTalla: "ninguna", unidad: "unidad", controlaStock: true },
  { id: "cortadora", nombre: "Cortadora de precisión", categoria: "herramienta", tipoTalla: "ninguna", unidad: "unidad", controlaStock: true },
  { id: "localizador-visual", nombre: "Localizador visual de fallas", categoria: "herramienta", tipoTalla: "ninguna", unidad: "unidad", controlaStock: true },
  { id: "cuenta-suite", nombre: "Cuenta Suite", categoria: "cuenta", tipoTalla: "ninguna", unidad: "cuenta", controlaStock: false },
];

export const DOTACIONES: PlantillaDotacion[] = [
  {
    id: "epp-base", tipo: "epp", cargo: null, proyectoId: null,
    items: [
      { itemId: "casco", cantidad: 1 },
      { itemId: "zapatos-seguridad", cantidad: 1 },
      { itemId: "chaleco-reflectante", cantidad: 1 },
      { itemId: "ropa-trabajo", cantidad: 2 },
      { itemId: "guantes", cantidad: 2 },
      { itemId: "lentes", cantidad: 1 },
    ],
  },
  { id: "epp-instalador", tipo: "epp", cargo: "Técnico instalador", proyectoId: null, items: [{ itemId: "arnes", cantidad: 1 }] },
  { id: "epp-mantencion", tipo: "epp", cargo: "Técnico de mantención", proyectoId: null, items: [{ itemId: "arnes", cantidad: 1 }] },
  { id: "herr-base", tipo: "herramientas", cargo: null, proyectoId: null, items: [{ itemId: "set-herramientas", cantidad: 1 }] },
  {
    id: "herr-instalador", tipo: "herramientas", cargo: "Técnico instalador", proyectoId: null,
    items: [{ itemId: "escalera", cantidad: 1 }, { itemId: "medidor-optico", cantidad: 1 }],
  },
  {
    id: "herr-mantencion", tipo: "herramientas", cargo: "Técnico de mantención", proyectoId: null,
    items: [{ itemId: "escalera", cantidad: 1 }, { itemId: "medidor-hfc", cantidad: 1 }],
  },
  {
    id: "herr-fusionador", tipo: "herramientas", cargo: "Técnico fusionador", proyectoId: null,
    items: [{ itemId: "medidor-optico", cantidad: 1 }, { itemId: "fusionadora", cantidad: 1 }, { itemId: "cortadora", cantidad: 1 }],
  },
  { id: "herr-ftth", tipo: "herramientas", cargo: null, proyectoId: "ftth-norte", items: [{ itemId: "localizador-visual", cantidad: 1 }] },
  { id: "suite-base", tipo: "suite", cargo: null, proyectoId: null, items: [{ itemId: "cuenta-suite", cantidad: 1 }] },
];

/* ---------- Ficha del técnico (ejemplo, semilla 20261114) ---------- */

export const COMUNAS = [
  "Santiago", "Maipú", "Puente Alto", "La Florida", "Quilicura", "Pudahuel",
  "San Bernardo", "Ñuñoa", "Recoleta", "Estación Central", "Independencia", "Renca",
];

export const CALLES = [
  "Av. Pajaritos", "Los Aromos", "Gran Avenida", "Av. Vicuña Mackenna", "Las Rosas", "San Pablo",
  "Av. La Florida", "Los Carrera", "Santa Rosa", "Av. Matta", "Lo Errázuriz", "Av. Independencia",
];

/** Contacto de emergencia de ejemplo: nombre y parentesco (concordantes). */
export const CONTACTOS: [string, string][] = [
  ["María", "madre"], ["Carmen", "madre"], ["Rosa", "madre"], ["Patricia", "pareja"], ["Claudia", "pareja"],
  ["Ana", "hermana"], ["Verónica", "hermana"], ["Juan", "padre"], ["Luis", "padre"], ["Jorge", "hermano"],
  ["Pedro", "hermano"], ["Sandra", "pareja"],
];
