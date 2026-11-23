import { fmt } from "@/domain/fechas";
import type { Catastro } from "@/domain/types";

export function listaCompra(catastro: Catastro): string {
  const filas = catastro.filas.filter((f) => f.aComprar > 0);
  return [`Lista de compra · corte ${fmt(catastro.corte)}`, "Según los filtros del catastro.", "",
    ...filas.map((f) => `• ${f.nombre} · talla ${f.talla ?? "única"}: ${f.aComprar} (${f.unidad})`), "",
    `Total por comprar: ${filas.reduce((s, f) => s + f.aComprar, 0)} unidades.`].join("\n");
}
