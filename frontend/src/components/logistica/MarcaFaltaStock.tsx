import { Chip } from "../Chip";

/** Marca transversal "Falta stock" (requiere compra). */
export function MarcaFaltaStock({ titulo }: { titulo?: string }) {
  return (
    <Chip nivel="crit" data-tip={titulo ?? "Bodega declaró ítems sin stock: requiere compra"}>
      Falta stock
    </Chip>
  );
}
