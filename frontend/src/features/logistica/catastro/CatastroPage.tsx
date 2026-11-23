import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Boton } from "@/components/Boton";
import { Campo } from "@/components/Campo";
import { EstadoCarga } from "@/components/EstadoCarga";
import { Panel } from "@/components/Panel";
import { useToast } from "@/components/Toast";
import { copiarTexto } from "@/components/copiar";
import { fmt } from "@/domain/fechas";
import { useCatastro, useContexto } from "@/services/queries";
import { DetalleSku } from "./DetalleSku";
import { TablaCatastro } from "./TablaCatastro";
import { filtroCatastroDesdeUrl, leerPlazo } from "./presentacion";
import { listaCompra } from "./listaCompra";
import css from "./catastro.module.css";

export default function CatastroPage() {
  const [params, setParams] = useSearchParams();
  const contexto = useContexto();
  const filtro = filtroCatastroDesdeUrl(params, contexto.data);
  const catastro = useCatastro(filtro);
  const [sku, setSku] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const temporizador = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const toast = useToast();
  useEffect(() => () => clearTimeout(temporizador.current), []);

  function cambiar(clave: string, valor: string) {
    setSku(null);
    setCopiado(false);
    setParams((actual) => {
      const siguiente = new URLSearchParams(actual);
      if (valor) siguiente.set(clave, valor);
      else siguiente.delete(clave);
      return siguiente;
    });
  }

  async function copiar() {
    if (!catastro.data) return;
    if (await copiarTexto(listaCompra(catastro.data))) {
      toast("Lista de compra copiada");
      setCopiado(true);
      clearTimeout(temporizador.current);
      temporizador.current = setTimeout(() => setCopiado(false), 1800);
    } else toast("No se pudo copiar la lista de compra. Intenta nuevamente.");
  }

  const datos = catastro.data;
  const seleccionada = datos?.filas.find((fila) => fila.skuId === sku);
  return <section className="view">
    <Panel titulo="Catastro de necesidades"
      bajada={datos ? `${datos.totales.skusConFaltante} ${datos.totales.skusConFaltante === 1 ? "ítem con faltante" : "ítems con faltante"} · ${datos.totales.unidadesAComprar} ${datos.totales.unidadesAComprar === 1 ? "unidad por comprar" : "unidades por comprar"}` : "Necesidades de solicitudes abiertas contra existencias de bodega."}
      acciones={<Boton onClick={() => void copiar()} disabled={!datos?.totales.unidadesAComprar || catastro.isFetching}>{copiado ? "Copiado" : "Copiar lista de compra"}</Boton>}>
      {contexto.isError ? <EstadoCarga error={contexto.error} onReintentar={() => void contexto.refetch()} /> : !contexto.data ? <EstadoCarga texto="Cargando filtros del catastro…" /> : <>
        <div className={`filters ${css.filtros}`}>
          <Campo etiqueta="Categoría" htmlFor="catastro-categoria"><select id="catastro-categoria" value={filtro.categoria ?? ""} onChange={(e) => cambiar("categoria", e.target.value)}>
            <option value="">Todas las categorías</option><option value="epp">EPP</option><option value="herramienta">Herramientas</option>
          </select></Campo>
          <Campo etiqueta="Proyecto" htmlFor="catastro-proyecto"><select id="catastro-proyecto" value={filtro.proyectoId ?? ""} onChange={(e) => cambiar("proyecto", e.target.value)}>
            <option value="">Todos los proyectos</option>{contexto.data.proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select></Campo>
          <Campo etiqueta="Plazo" htmlFor="catastro-plazo"><select id="catastro-plazo" value={leerPlazo(params)} onChange={(e) => cambiar("plazo", e.target.value)}>
            <option value="5">Próximos 5 días hábiles</option><option value="10">Próximos 10 días hábiles</option><option value="todo">Todo</option>
          </select></Campo>
          <label className={css.casilla}><input type="checkbox" checked={Boolean(filtro.soloConFaltante)} onChange={(e) => cambiar("faltante", e.target.checked ? "1" : "")} />Solo con faltante</label>
        </div>
        <p className="sub">Corte: {fmt(contexto.data.hoy)}. El plazo incluye solicitudes atrasadas. Apartado significa reservado para una entrega.</p>
        {catastro.isError ? <EstadoCarga error={catastro.error} onReintentar={() => void catastro.refetch()} /> : !datos ? <EstadoCarga texto="Cargando necesidades y stock…" /> : <TablaCatastro filas={datos.filas} onAbrir={setSku} />}
      </>}
    </Panel>
    {seleccionada && contexto.data ? <DetalleSku key={seleccionada.skuId} fila={seleccionada} contexto={contexto.data} onCerrar={() => setSku(null)} /> : null}
  </section>;
}
