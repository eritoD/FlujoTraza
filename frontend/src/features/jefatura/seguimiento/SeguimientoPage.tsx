/**
 * Pestaña "Seguimiento por área" (sección SEGUIMIENTO + renderMatrix del prototipo).
 * Orden y agrupación viven en la URL: orden (riesgo por defecto, dia, nombre, avance) y agrupar (1 por defecto, 0).
 */
import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { EstadoCarga } from "@/components/EstadoCarga";
import { Vacio } from "@/components/Vacio";
import type { Ingreso } from "@/domain/types";
import { useFiltrosJefatura } from "../useFiltrosJefatura";
import { useIngresosFiltrados } from "../useIngresosFiltrados";
import { LeyendaMarcas } from "./LeyendaMarcas";
import { MatrizTareas } from "./MatrizTareas";
import css from "./seguimiento.module.css";

type Orden = "riesgo" | "dia" | "nombre" | "avance";

const ORDENES: { id: Orden; texto: string }[] = [
  { id: "riesgo", texto: "Mayor atraso" },
  { id: "dia", texto: "Día D" },
  { id: "nombre", texto: "Nombre" },
  { id: "avance", texto: "Menor avance" },
];

const COMPARAR: Record<Orden, (a: Ingreso, b: Ingreso) => number> = {
  riesgo: (a, b) =>
    b.resumen.nVencidas - a.resumen.nVencidas ||
    b.resumen.maxAtraso - a.resumen.maxAtraso ||
    b.resumen.nPorVencer - a.resumen.nPorVencer ||
    a.resumen.avance - b.resumen.avance,
  dia: (a, b) => (a.diaD < b.diaD ? -1 : a.diaD > b.diaD ? 1 : 0) || a.tecnico.nombre.localeCompare(b.tecnico.nombre),
  nombre: (a, b) => a.tecnico.nombre.localeCompare(b.tecnico.nombre),
  avance: (a, b) => a.resumen.avance - b.resumen.avance,
};

export default function SeguimientoPage() {
  const { filtrados, filtros, contexto, cargando, error, reintentar } = useIngresosFiltrados();
  const { abrirTecnico } = useFiltrosJefatura();
  const [params, setParams] = useSearchParams();

  const ordenParam = params.get("orden");
  const orden: Orden = ORDENES.some((o) => o.id === ordenParam) ? (ordenParam as Orden) : "riesgo";
  const agrupar = params.get("agrupar") !== "0";

  const cambiar = (clave: string, valor: string | null) => {
    const p = new URLSearchParams(params);
    if (valor === null) p.delete(clave);
    else p.set(clave, valor);
    setParams(p, { replace: true });
  };

  const lista = useMemo(() => filtrados.slice().sort(COMPARAR[orden]), [filtrados, orden]);

  let contenido;
  if (error) contenido = <EstadoCarga error={error} onReintentar={reintentar} />;
  else if (cargando || !contexto) contenido = <EstadoCarga />;
  else if (!lista.length) contenido = <Vacio>Ningún técnico coincide con los filtros.</Vacio>;
  else
    contenido = (
      <MatrizTareas lista={lista} agrupar={agrupar} contexto={contexto} areaFiltro={filtros.areaId} onAbrir={abrirTecnico} />
    );

  return (
    <section className="view">
      <div className="panel">
        <div className="matrix-tools">
          <LeyendaMarcas />
          <div className={css.controles}>
            <div className={`field ${css.campoOrden}`}>
              <label htmlFor="m-sort">Ordenar</label>
              <select id="m-sort" value={orden} onChange={(e) => cambiar("orden", e.target.value === "riesgo" ? null : e.target.value)}>
                {ORDENES.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.texto}
                  </option>
                ))}
              </select>
            </div>
            <label className={css.casilla}>
              <input type="checkbox" id="m-group" checked={agrupar} onChange={(e) => cambiar("agrupar", e.target.checked ? null : "0")} />{" "}
              Agrupar por grupo de ingreso
            </label>
          </div>
        </div>
        <div className="matrix">{contenido}</div>
      </div>
    </section>
  );
}
