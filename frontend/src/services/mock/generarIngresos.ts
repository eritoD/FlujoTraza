/**
 * Port línea a línea del generador de ingresos del prototipo (panel-jefatura.html).
 *
 * Misma semilla (20261112), mismo mulberry32 y MISMO ORDEN DE LLAMADAS AL AZAR:
 * por técnico: proyecto, cargo, días de pre-aviso; luego por cada tarea en ORDEN_SIMULACION
 * una llamada para decidir si va a tiempo y una segunda solo cuando corresponde.
 * No agregar llamadas a este flujo: desplazaría la secuencia y cambiaría los números aprobados.
 *
 * Ajuste 9 (ARQUITECTURA.md §4.2): el prototipo precalcula cuándo se cerrará cada tarea; aquí solo
 * se guarda `cerradaEl` si esa fecha ya ocurrió a la fecha de corte. El estado resultante es idéntico.
 */
import { ORDEN_SIMULACION, TAREAS, TAREA_POR_ID } from "@/domain/constantes";
import { maxFecha, sumarHabiles } from "@/domain/fechas";
import type { IngresoHechos, TareaHechos } from "@/domain/reglasIngreso";
import type { ISODate, Tallas, TareaDefId } from "@/domain/types";
import { crearAzar, SEMILLA_INGRESOS } from "./rng";
import {
  CANCELADO,
  CARGOS,
  GRUPOS_MOCK,
  NOMBRES_TECNICOS,
  PERFIL_AREA,
  PROYECTOS,
  responsableDe,
} from "./maestros";

/**
 * Genera los 37 ingresos del prototipo.
 * @param tallaDe tallas del técnico n (0-based); vienen del segundo flujo de azar.
 */
export function generarIngresos(hoy: ISODate, tallaDe: (n: number) => Tallas): IngresoHechos[] {
  const azar = crearAzar(SEMILLA_INGRESOS);
  const { rnd, ri, pick } = azar;
  const ingresos: IngresoHechos[] = [];
  let ni = 0;

  GRUPOS_MOCK.forEach((g, gi) => {
    for (let i = 0; i < g.n; i++) {
      const proyecto = pick(PROYECTOS);
      const cargo = pick(CARGOS);
      const n = ni++;
      let pre = sumarHabiles(g.diaD, -ri(2, 7));
      if (pre > hoy) pre = hoy;
      const cancelado = gi === CANCELADO.grupoIndice && i === CANCELADO.tecnicoIndice;

      // Simulación de cuándo se cierra cada tarea (orden SIM_ORDER del prototipo).
      const cuando = {} as Record<TareaDefId, ISODate>;
      for (const id of ORDEN_SIMULACION) {
        const def = TAREA_POR_ID[id];
        const plazo = sumarHabiles(g.diaD, def.offset);
        let [pOk, atrasoMax] = PERFIL_AREA[def.areaId];
        if (def.areaId === "logistica" && proyecto.id === "hogar-sur") pOk -= 0.15;
        const desfase = rnd() < pOk ? (def.esCurso ? 0 : -ri(0, 2)) : ri(1, atrasoMax);
        let fecha = sumarHabiles(plazo, desfase);
        if (def.offset < 0 && fecha < pre) fecha = pre;
        if (def.esCurso && fecha < g.diaD) fecha = g.diaD;
        if (def.deps.length) fecha = maxFecha(fecha, ...def.deps.map((d) => cuando[d])) as ISODate;
        cuando[id] = fecha;
      }

      const tareas = {} as Record<TareaDefId, TareaHechos>;
      for (const def of TAREAS) {
        tareas[def.id] = {
          defId: def.id,
          areaId: def.areaId,
          responsableId: responsableDe(def.areaId, proyecto.id),
          plazo: sumarHabiles(g.diaD, def.offset),
          cerradaEl: !cancelado && cuando[def.id] <= hoy ? cuando[def.id] : null,
        };
      }

      const num = String(n + 1).padStart(2, "0");
      ingresos.push({
        id: `ing-${num}`,
        tecnico: { id: `tec-${num}`, nombre: NOMBRES_TECNICOS[n], cargo, tallas: tallaDe(n) },
        proyectoId: proyecto.id,
        grupoId: g.id,
        diaD: g.diaD,
        preAviso: pre,
        cancelado,
        ...(cancelado ? { motivoCancelacion: CANCELADO.motivo } : {}),
        tareas,
      });
    }
  });
  return ingresos;
}
