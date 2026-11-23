/**
 * Lee y escribe los filtros de jefatura en los parámetros de la URL:
 * proyecto, grupo, estado, area, q, más tecnico (ficha lateral). Se conservan al cambiar de pestaña.
 */
import { useCallback, useMemo } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AREAS, ESTADOS_INGRESO } from "@/domain/constantes";
import type { AreaId, FiltrosJefatura, IngresoId } from "@/domain/types";

/** Nombre del parámetro de URL de cada filtro. */
export const PARAMETRO_FILTRO: Record<keyof FiltrosJefatura, string> = {
  proyectoId: "proyecto",
  grupoId: "grupo",
  estado: "estado",
  areaId: "area",
  q: "q",
};

export type VistaJefatura = "resumen" | "seguimiento" | "grupos";

function leerFiltros(p: URLSearchParams): FiltrosJefatura {
  const estado = p.get("estado") ?? "";
  const area = p.get("area") ?? "";
  return {
    proyectoId: p.get("proyecto") ?? "",
    grupoId: p.get("grupo") ?? "",
    estado: estado === "riesgo" || ESTADOS_INGRESO.some((e) => e.id === estado) ? (estado as FiltrosJefatura["estado"]) : "",
    areaId: AREAS.some((a) => a.id === area) ? (area as AreaId) : "",
    q: p.get("q") ?? "",
  };
}

export function useFiltrosJefatura() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const filtros = useMemo(() => leerFiltros(params), [params]);
  const tecnicoId: IngresoId | null = params.get("tecnico") || null;

  const conCambio = useCallback(
    (cambios: Partial<Record<string, string | null>>): URLSearchParams => {
      const p = new URLSearchParams(params);
      for (const [k, v] of Object.entries(cambios)) {
        if (v === null || v === undefined || v === "") p.delete(k);
        else p.set(k, v);
      }
      return p;
    },
    [params],
  );

  /** Cambia un filtro manteniendo los demás. La búsqueda por texto reemplaza la entrada del historial. */
  const setFiltro = useCallback(
    <K extends keyof FiltrosJefatura>(clave: K, valor: FiltrosJefatura[K]) => {
      setParams(conCambio({ [PARAMETRO_FILTRO[clave]]: valor }), { replace: clave === "q" });
    },
    [setParams, conCambio],
  );

  const limpiar = useCallback(() => {
    setParams(conCambio({ proyecto: null, grupo: null, estado: null, area: null, q: null }));
  }, [setParams, conCambio]);

  /** Equivale a setFilter(...) + location.hash = "seguimiento" del prototipo. */
  const irConFiltro = useCallback(
    <K extends keyof FiltrosJefatura>(clave: K, valor: FiltrosJefatura[K], vista: VistaJefatura = "seguimiento") => {
      navigate({ pathname: `/jefatura/${vista}`, search: conCambio({ [PARAMETRO_FILTRO[clave]]: valor }).toString() });
    },
    [navigate, conCambio],
  );

  const abrirTecnico = useCallback(
    (id: IngresoId) => setParams(conCambio({ tecnico: id })),
    [setParams, conCambio],
  );
  const cerrarTecnico = useCallback(() => setParams(conCambio({ tecnico: null })), [setParams, conCambio]);

  /** Parámetros actuales (para enlaces que deben conservar filtros). */
  const search = params.toString();

  return { filtros, setFiltro, limpiar, irConFiltro, tecnicoId, abrirTecnico, cerrarTecnico, search, pathname };
}
