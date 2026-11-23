import { useEffect, useId, useRef, useState } from "react";
import { Boton } from "@/components/Boton";
import { EstadoCarga } from "@/components/EstadoCarga";
import { useAvisos } from "@/services/queries";
import { ListaAvisos } from "./ListaAvisos";
import { useAvisosVistos } from "./useAvisosVistos";
import css from "./avisos.module.css";

export function IndicadorAvisos() {
  const avisos = useAvisos();
  const { vistos, marcarVistos } = useAvisosVistos();
  const [abierto, setAbierto] = useState(false);
  const contenedor = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const id = useId();
  const nuevos = avisos.data?.filter((a) => !vistos.has(a.id)).length ?? 0;

  // También marca lo que termina de cargar mientras el desplegable está abierto.
  useEffect(() => {
    if (abierto && avisos.data) marcarVistos(avisos.data.map((a) => a.id));
  }, [abierto, avisos.data, marcarVistos]);

  useEffect(() => {
    if (!abierto) return;
    function fuera(e: PointerEvent) {
      if (!contenedor.current?.contains(e.target as Node)) setAbierto(false);
    }
    document.addEventListener("pointerdown", fuera);
    return () => document.removeEventListener("pointerdown", fuera);
  }, [abierto]);

  function alternar() {
    setAbierto((valor) => !valor);
  }

  return <div ref={contenedor} className={css.indicador} onKeyDown={(e) => {
    if (e.key === "Escape" && abierto) { e.stopPropagation(); setAbierto(false); boton.current?.focus(); }
  }} onBlur={(e) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setAbierto(false);
  }}>
    <Boton pequeno ref={boton} aria-expanded={abierto} aria-controls={id} onClick={alternar}>
      Avisos de Logística <span className={css.contador} aria-live="polite">{avisos.isError ? "Sin datos" : avisos.isPending ? "…" : `${nuevos} nuevos`}</span>
    </Boton>
    {abierto ? <section id={id} className={css.desplegable} aria-label="Avisos de Logística">
      <div className={css.cabecera}><div><h2>Avisos de Logística</h2><p className="sub">{avisos.data?.length ?? 0} vigentes · {nuevos} nuevos</p></div><Boton pequeno onClick={() => { setAbierto(false); boton.current?.focus(); }}>Cerrar</Boton></div>
      {avisos.isError ? <EstadoCarga error={avisos.error} onReintentar={() => void avisos.refetch()} /> : !avisos.data ? <EstadoCarga texto="Cargando avisos…" /> : <ListaAvisos compacta avisos={avisos.data} vistos={vistos} onVer={(a) => { marcarVistos([a.id]); setAbierto(false); }} />}
      <p className={css.pie}>Los avisos vistos siguen vigentes hasta que se resuelva su causa.</p>
    </section> : null}
  </div>;
}
