import { esFechaValida } from "./fechas";

export const CABECERA_ENTREGAS = "ingreso_id,rut,tipo,estado,fecha";

export interface EntregaExterna {
  ingresoId: string;
  rut: string;
  tipo: "epp" | "herramientas";
  estado: "parcial" | "completa";
  fecha: string;
}

export type ResultadoEntrega = {
  fila: number;
  tecnico?: string;
  tipo?: EntregaExterna["tipo"];
  estado?: EntregaExterna["estado"];
  fecha?: string;
  resultado: "aplicable" | "aplicada" | "sin_cambios" | "bloqueada" | "invalida";
  mensaje: string;
};

/** Formato provisional: admite coma o punto y coma, BOM y campos entre comillas en una sola línea. */
type FilaCsv = { fila: number; entrega?: EntregaExterna; error?: string };

export function leerEntregas(csv: string): FilaCsv[] {
  if (csv.length > 500_000) throw new Error("El archivo supera el límite de 500.000 caracteres.");
  const [primera, ...resto] = csv.replace(/^\uFEFF/, "").split(/\r?\n/);
  const sep = primera.includes(";") ? ";" : ",";
  const campo = new RegExp(`^\\s*(?:"((?:[^"]|"")*)"|([^"${sep}]*))\\s*(?:${sep}|$)`);
  function celdas(linea: string): string[] {
    const resultado: string[] = [];
    while (true) {
      const m = campo.exec(linea);
      if (!m) return [];
      resultado.push((m[1]?.replace(/""/g, '"') ?? m[2]).trim());
      if (!m[0].endsWith(sep)) return resultado;
      linea = linea.slice(m[0].length);
    }
  }
  if (primera.length > 200 || celdas(primera).join(",").toLowerCase() !== CABECERA_ENTREGAS) {
    throw new Error(`La primera fila debe ser: ${CABECERA_ENTREGAS}.`);
  }
  const filas = resto.flatMap<FilaCsv>((linea, i) => {
    if (!linea.trim()) return [];
    const fila = i + 2;
    if (linea.length > 250) return [{ fila, error: "La fila supera los 250 caracteres." }];
    const valores = celdas(linea);
    const [ingresoId, rut, tipo, estado, fecha] = valores;
    if (valores.length !== 5 || (!ingresoId && !rut) || (tipo !== "epp" && tipo !== "herramientas")
      || (estado !== "parcial" && estado !== "completa") || !esFechaValida(fecha)) {
      return [{ fila, error: "Indica ID o RUT, tipo válido, entrega parcial/completa y fecha AAAA-MM-DD." }];
    }
    return [{ fila, entrega: { ingresoId, rut, tipo, estado, fecha } }];
  });
  if (!filas.length || filas.length > 2000) throw new Error("El archivo debe contener entre 1 y 2.000 filas de entregas.");
  return filas;
}
