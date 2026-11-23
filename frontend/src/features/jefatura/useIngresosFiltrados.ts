/**
 * Ingresos + contexto + filtros de la URL → { todos, filtrados, sinFiltroEstado }.
 * `sinFiltroEstado` es la base de la barra de estados (filtered(true) del prototipo).
 */
import { useMemo } from "react";
import { filtrarIngresos } from "@/domain/filtros";
import type { Contexto, FiltrosJefatura, Ingreso } from "@/domain/types";
import { useContexto, useIngresos } from "@/services/queries";
import { useFiltrosJefatura } from "./useFiltrosJefatura";

export interface IngresosFiltrados {
  todos: Ingreso[];
  filtrados: Ingreso[];
  sinFiltroEstado: Ingreso[];
  filtros: FiltrosJefatura;
  contexto: Contexto | undefined;
  cargando: boolean;
  error: unknown;
  reintentar: () => void;
}

const VACIO: Ingreso[] = [];

export function useIngresosFiltrados(): IngresosFiltrados {
  const { filtros } = useFiltrosJefatura();
  const ingresos = useIngresos();
  const contexto = useContexto();
  const todos = ingresos.data ?? VACIO;
  const filtrados = useMemo(() => filtrarIngresos(todos, filtros), [todos, filtros]);
  const sinFiltroEstado = useMemo(() => filtrarIngresos(todos, filtros, { ignorarEstado: true }), [todos, filtros]);
  return {
    todos,
    filtrados,
    sinFiltroEstado,
    filtros,
    contexto: contexto.data,
    cargando: ingresos.isPending || contexto.isPending,
    error: ingresos.error ?? contexto.error,
    reintentar: () => {
      void ingresos.refetch();
      void contexto.refetch();
    },
  };
}
