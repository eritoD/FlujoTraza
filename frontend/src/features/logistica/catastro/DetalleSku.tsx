import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import { Boton } from "@/components/Boton";
import { Campo } from "@/components/Campo";
import { Drawer } from "@/components/Drawer";
import { mensajeDeError } from "@/components/EstadoCarga";
import { useToast } from "@/components/Toast";
import { fmt } from "@/domain/fechas";
import type { Contexto, FilaCatastro } from "@/domain/types";
import { useAjustarStock } from "@/services/queries";
import { leerCantidad } from "./presentacion";
import css from "./catastro.module.css";

export function DetalleSku({ fila, contexto, onCerrar }: { fila: FilaCatastro; contexto: Contexto; onCerrar: () => void }) {
  const [enBodega, setEnBodega] = useState(String(fila.enBodega));
  const [enCompra, setEnCompra] = useState(String(fila.enCompra));
  const [nota, setNota] = useState("");
  const [error, setError] = useState("");
  const mutacion = useAjustarStock();
  const toast = useToast();
  const panel = useRef<HTMLDivElement>(null);
  const cerrar = () => { if (!mutacion.isPending) onCerrar(); };

  // El Drawer compartido gestiona Escape y devuelve el foco; aquí se contiene la tabulación.
  function contenerFoco(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "Tab") return;
    const controles = panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled)');
    if (!controles?.length) return;
    const primero = controles[0], ultimo = controles[controles.length - 1];
    if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (mutacion.isPending) return;
    const bodega = leerCantidad(enBodega), compra = leerCantidad(enCompra);
    if (bodega === null || compra === null) { setError("Ingresa cantidades enteras iguales o mayores que cero."); return; }
    setError("");
    try {
      await mutacion.mutateAsync({ skuId: fila.skuId, enBodega: bodega, enCompra: compra, nota: nota.trim() || undefined });
      toast("Stock actualizado");
      onCerrar();
    } catch (e) { setError(mensajeDeError(e)); }
  }

  return <Drawer etiqueta={`Necesidades de ${fila.nombre}, talla ${fila.talla ?? "única"}`} onCerrar={cerrar}>
    <div ref={panel} className={css.detalle} onKeyDown={contenerFoco}>
      <div className="dr-h"><div className="row"><div><h3>{fila.nombre}</h3><div className="sub">Talla {fila.talla ?? "única"} · unidad de medida: {fila.unidad}</div></div><Boton pequeno data-foco-inicial disabled={mutacion.isPending} onClick={cerrar}>Cerrar</Boton></div></div>
      <div className="dr-b">
        <section><h4>Quién lo necesita</h4>
          <ul className={css.demanda}>{fila.demanda.map((d) => <li key={d.solicitudId}>
            <Link className={css.enlace} to={`/logistica/solicitudes/${encodeURIComponent(d.solicitudId)}`}><span className="mono">{d.folio}</span> · Ver solicitud</Link>
            <div>{contexto.proyectos.find((p) => p.id === d.proyectoId)?.nombre ?? d.proyectoId}</div>
            <div className="sub">{contexto.grupos.find((g) => g.id === d.grupoId)?.nombre ?? d.grupoId} · plazo {fmt(d.plazo)} · {d.cantidad} {d.cantidad === 1 ? "unidad" : "unidades"}</div>
            <div>{d.tecnicos.join(", ")}</div>
          </li>)}</ul>
        </section>
        <section><h4>Corregir stock</h4><p className="sub">En bodega es el conteo físico, incluidas las unidades apartadas. En compra son las unidades encargadas y aún no recibidas.</p>
          <form className={css.formulario} onSubmit={(e) => void guardar(e)} aria-busy={mutacion.isPending}>
            <Campo etiqueta="En bodega" htmlFor="stock-bodega"><input id="stock-bodega" type="number" min="0" step="1" required value={enBodega} disabled={mutacion.isPending} onChange={(e) => setEnBodega(e.target.value)} /></Campo>
            <Campo etiqueta="En compra" htmlFor="stock-compra"><input id="stock-compra" type="number" min="0" step="1" required value={enCompra} disabled={mutacion.isPending} onChange={(e) => setEnCompra(e.target.value)} /></Campo>
            <Campo etiqueta="Nota opcional" htmlFor="stock-nota"><input id="stock-nota" value={nota} disabled={mutacion.isPending} onChange={(e) => setNota(e.target.value)} placeholder="Motivo del ajuste o fecha de llegada" /></Campo>
            {error ? <p className="crit-t" role="alert">No se pudo guardar el ajuste. {error}</p> : null}
            <Boton variante="primario" type="submit" disabled={mutacion.isPending}>{mutacion.isPending ? "Guardando…" : "Guardar ajuste de stock"}</Boton>
          </form>
          {fila.faltanteDeclarado ? <p className="sub">El faltante declarado por bodega se resuelve desde la solicitud al revisar o reservar el ítem.</p> : null}
        </section>
      </div>
    </div>
  </Drawer>;
}
