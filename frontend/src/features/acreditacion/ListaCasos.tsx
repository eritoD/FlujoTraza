import { useMemo, useState } from "react";
import { Chip } from "@/components/Chip";
import type { CasoAcreditacion, VentanaFolio } from "@/domain/acreditacion";
import type { Ingreso } from "@/domain/types";
import { PuntosCaso } from "./PasosCaso";
import { cierreDeFolio, filtrarCasos, pasosDeCaso, requiereAccion, type FiltroCasos } from "./modelo";
import css from "./acreditacion.module.css";

const FILTROS: { id: FiltroCasos; texto: string }[] = [
  { id: "todos", texto: "Todos" },
  { id: "accion", texto: "Requieren acción" },
  { id: "mandante", texto: "En el mandante" },
  { id: "acreditados", texto: "Acreditados" },
  { id: "cerrados", texto: "Cerrados" },
];

/** Casos ordenados por urgencia: primero los que cierran antes y los que requieren acción. */
export function ListaCasos({
  casos, ventanas, ingresos, activoId, hoy, feriados, ocupado, filtro, onFiltro, onElegir,
}: {
  casos: CasoAcreditacion[];
  ventanas: VentanaFolio[];
  ingresos: Ingreso[];
  activoId?: string;
  hoy: string;
  feriados: string[];
  ocupado: boolean;
  filtro: FiltroCasos;
  onFiltro: (f: FiltroCasos) => void;
  onElegir: (id: string) => void;
}) {
  const [texto, setTexto] = useState("");
  const filas = useMemo(() => {
    const filas = filtrarCasos(casos, filtro, texto).map((c) => {
      const ventana = ventanas.find((v) => v.id === c.ventanaId);
      return {
        caso: c,
        cierre: cierreDeFolio(c, ventana, hoy, feriados),
        pasos: pasosDeCaso(c, ingresos.find((i) => i.id === c.ingresoId)),
      };
    });
    const peso = (f: (typeof filas)[number]) => (f.caso.cancelado ? 3 : requiereAccion(f.caso) ? 0 : f.caso.estadoFolio === "en_auditoria" ? 1 : 2);
    return filas.sort((a, b) => peso(a) - peso(b) || (a.cierre?.dias ?? 99) - (b.cierre?.dias ?? 99) || a.caso.nombre.localeCompare(b.caso.nombre, "es-CL"));
  }, [casos, ventanas, ingresos, filtro, texto, hoy, feriados]);

  return (
    <div className={css.pila}>
      <input
        type="search" className={css.buscador} placeholder="Buscar por nombre, RUT o mandante" aria-label="Buscar caso"
        value={texto} onChange={(e) => setTexto(e.target.value)}
      />
      <div className={css.filtroChips} role="group" aria-label="Filtrar casos">
        {FILTROS.map((f) => (
          <button key={f.id} type="button" className={css.filtroChip} aria-pressed={filtro === f.id} onClick={() => onFiltro(f.id)}>{f.texto}</button>
        ))}
      </div>
      {filas.length ? (
        <ul className={css.casos} aria-label="Casos registrados">
          {filas.map(({ caso: c, cierre, pasos }) => {
            const actual = pasos.find((p) => p.estado === "alerta") ?? pasos.find((p) => p.estado === "actual") ?? pasos.at(-1)!;
            return (
              <li key={c.id}>
                <button
                  type="button" className={css.fila2} aria-current={activoId === c.id ? "true" : undefined}
                  disabled={ocupado} onClick={() => onElegir(c.id)}
                >
                  <span className={css.filaArriba}>
                    <strong>{c.nombre}</strong>
                    {cierre && <Chip nivel={cierre.nivel}>{cierre.texto}</Chip>}
                    {c.cancelado && <Chip nivel="crit">{c.estado === "seleccionado" ? "Descartado" : "Cancelado"}</Chip>}
                    {c.estadoFolio === "acreditado" && !c.cancelado && <Chip nivel="ok">Acreditado</Chip>}
                  </span>
                  <span className={css.filaMeta}>{c.rut} · {c.mandante}</span>
                  <span className={css.filaAbajo}>
                    <PuntosCaso pasos={pasos} />
                    <span className={css.filaPaso} data-estado={actual.estado}>{actual.nombre}: {actual.detalle}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="sub">{casos.length ? "Ningún caso coincide con el filtro." : "Aún no hay casos. Registra el primer ingreso."}</p>
      )}
    </div>
  );
}
