import { Boton } from "@/components/Boton";
import { Vacio } from "@/components/Vacio";
import { fmt } from "@/domain/fechas";
import type { FilaCatastro, SkuId } from "@/domain/types";
import { agruparCatastro } from "./presentacion";
import css from "./catastro.module.css";

export function TablaCatastro({ filas, onAbrir }: { filas: FilaCatastro[]; onAbrir: (sku: SkuId) => void }) {
  if (!filas.length) return <Vacio>No hay necesidades para los filtros elegidos.</Vacio>;
  return <div className={css.tablaContenedor} tabIndex={0} role="region" aria-label="Necesidades por ítem y talla">
    <table className={css.tabla}>
      <caption className={css.soloLectores}>Necesidades y stock por talla. Seleccionar una fila permite ver su demanda y corregir el stock.</caption>
      <thead><tr><th scope="col">Ítem</th><th scope="col">Talla</th><th scope="col" className="r">Necesario</th><th scope="col" className={css.ocultarMovil}>Apartado</th><th scope="col" className="r">En bodega</th><th scope="col" className="r">Disponible</th><th scope="col" className="r">Falta</th><th scope="col" className={css.ocultarMovil}>En compra</th><th scope="col" className="r">Por comprar</th><th scope="col">Primer plazo</th></tr></thead>
      {agruparCatastro(filas).map((grupo) => <tbody key={grupo.itemId}>
        {grupo.filas.map((fila) => <tr key={fila.skuId} className="click" onClick={() => onAbrir(fila.skuId)}>
          <th scope="row"><Boton variante="link" className={css.abrir} onClick={(e) => { e.stopPropagation(); onAbrir(fila.skuId); }} aria-label={`Ver necesidades y ajustar stock de ${fila.nombre}, talla ${fila.talla ?? "única"}`}>{fila.nombre}</Boton>{fila.faltanteDeclarado ? <div className="warn-t sub">Faltante declarado</div> : null}</th>
          <td>{fila.talla ?? "Única"}</td><td className="r num">{fila.necesario}</td><td className={`${css.ocultarMovil} num`}>{fila.comprometido}</td><td className="r num">{fila.enBodega}</td><td className="r num">{fila.disponible}</td>
          <td className={`r num ${fila.faltante ? fila.aComprar ? "crit-t" : "warn-t" : ""}`}>{fila.faltante}</td><td className={`${css.ocultarMovil} num`}>{fila.enCompra}</td><td className={`r num ${fila.aComprar ? "crit-t" : ""}`}>{fila.aComprar}</td><td className={css.fecha}>{fila.primerPlazo ? fmt(fila.primerPlazo) : "—"}</td>
        </tr>)}
        {grupo.filas.length > 1 ? <tr className={css.subtotal}><th scope="row" colSpan={2}>Subtotal · {grupo.nombre}</th><td className="r num">{grupo.necesario}</td><td className={`${css.ocultarMovil} num`}>{grupo.comprometido}</td><td className="r num">{grupo.enBodega}</td><td className="r num">{grupo.disponible}</td><td className={`r num ${grupo.faltante ? grupo.aComprar ? "crit-t" : "warn-t" : ""}`}>{grupo.faltante}</td><td className={`${css.ocultarMovil} num`}>{grupo.enCompra}</td><td className={`r num ${grupo.aComprar ? "crit-t" : ""}`}>{grupo.aComprar}</td><td>{grupo.primerPlazo ? fmt(grupo.primerPlazo) : "—"}</td></tr> : null}
      </tbody>)}
    </table>
  </div>;
}
