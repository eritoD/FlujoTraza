import { compararTalla } from "@/domain/catastro";
import { sumarHabiles } from "@/domain/fechas";
import type { Contexto, FilaCatastro } from "@/domain/types";
import type { FiltroCatastro } from "@/services/api";

export function leerPlazo(params: URLSearchParams): "5" | "10" | "todo" {
  const plazo = params.get("plazo");
  return plazo === "10" || plazo === "todo" ? plazo : "5";
}

export function filtroCatastroDesdeUrl(params: URLSearchParams, contexto?: Contexto): FiltroCatastro {
  const categoria = params.get("categoria"), plazo = leerPlazo(params), proyecto = params.get("proyecto");
  return {
    categoria: categoria === "epp" || categoria === "herramienta" ? categoria : undefined,
    proyectoId: contexto?.proyectos.some((p) => p.id === proyecto) ? proyecto! : undefined,
    plazoHasta: contexto && plazo !== "todo" ? sumarHabiles(contexto.hoy, Number(plazo), contexto.feriados) : undefined,
    soloConFaltante: params.get("faltante") === "1",
  };
}

export function agruparCatastro(filas: readonly FilaCatastro[]) {
  const grupos = new Map<string, FilaCatastro[]>();
  for (const fila of filas) {
    const grupo = grupos.get(fila.itemId) ?? [];
    grupo.push(fila);
    grupos.set(fila.itemId, grupo);
  }
  return [...grupos.values()].map((grupo) => {
    const sumar = (campo: "necesario" | "comprometido" | "enBodega" | "disponible" | "faltante" | "enCompra" | "aComprar") => grupo.reduce((total, f) => total + f[campo], 0);
    return {
      itemId: grupo[0].itemId, nombre: grupo[0].nombre,
      filas: [...grupo].sort((a, b) => compararTalla(a.talla, b.talla)),
      necesario: sumar("necesario"), comprometido: sumar("comprometido"), enBodega: sumar("enBodega"),
      disponible: sumar("disponible"), faltante: sumar("faltante"), enCompra: sumar("enCompra"), aComprar: sumar("aComprar"),
      primerPlazo: grupo.flatMap((f) => f.primerPlazo ? [f.primerPlazo] : []).sort()[0] ?? null,
    };
  });
}

export function leerCantidad(valor: string): number | null {
  if (!/^\d+$/.test(valor.trim())) return null;
  const cantidad = Number(valor);
  return Number.isSafeInteger(cantidad) ? cantidad : null;
}
