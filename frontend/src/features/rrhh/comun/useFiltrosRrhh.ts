/** Filtros de RRHH en la URL (proyecto, grupo, q, etapa), con el mismo patrón que Jefatura. */
import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { leerFiltrosRrhh, type FiltrosRrhh } from "../logica";

const PARAMETRO: Record<keyof FiltrosRrhh, string> = { proyectoId: "proyecto", grupoId: "grupo", q: "q", etapa: "etapa" };

export function useFiltrosRrhh() {
  const [params, setParams] = useSearchParams();
  const filtros = useMemo(() => leerFiltrosRrhh(params), [params]);

  const setFiltro = useCallback(
    <K extends keyof FiltrosRrhh>(clave: K, valor: FiltrosRrhh[K]) => {
      const p = new URLSearchParams(params);
      if (valor) p.set(PARAMETRO[clave], String(valor));
      else p.delete(PARAMETRO[clave]);
      setParams(p, { replace: clave === "q" });
    },
    [params, setParams],
  );

  const limpiar = useCallback(() => {
    const p = new URLSearchParams(params);
    for (const k of Object.values(PARAMETRO)) p.delete(k);
    setParams(p);
  }, [params, setParams]);

  const tecnicoId = params.get("tecnico") || null;
  /** Destino que abre el detalle lateral del técnico conservando los filtros. */
  const hrefTecnico = useCallback(
    (id: string) => {
      const p = new URLSearchParams(params);
      p.set("tecnico", id);
      return { search: `?${p}` };
    },
    [params],
  );
  const cerrarTecnico = useCallback(() => {
    const p = new URLSearchParams(params);
    p.delete("tecnico");
    setParams(p, { replace: true });
  }, [params, setParams]);

  const hay = Boolean(filtros.proyectoId || filtros.grupoId || filtros.q || filtros.etapa);
  return { filtros, setFiltro, limpiar, hay, search: params.toString(), tecnicoId, hrefTecnico, cerrarTecnico };
}
