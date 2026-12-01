import { motivosBloqueo, textoBloqueos } from "@/domain/frentes";
import { leerEntregas, type ResultadoEntrega } from "@/domain/importarEntregas";
import { normalizarRut } from "@/domain/rrhh";
import { estaAbierta, type LineaHechos, type SolicitudHechos } from "@/domain/solicitudes";
import type { IngresoHechos } from "@/domain/reglasIngreso";
import { ApiError, type ImportarEntregasInput } from "../api";
import type { MockStore } from "./store";

interface Objetivo {
  ingreso: IngresoHechos;
  solicitud: SolicitudHechos;
  linea: LineaHechos;
}

export function procesarEntregas(
  store: MockStore,
  input: ImportarEntregasInput,
  aplicar: (objetivo: Objetivo, estado: "parcial" | "completa", fecha: string) => void,
): ResultadoEntrega[] {
  let filas: ReturnType<typeof leerEntregas>;
  try {
    filas = leerEntregas(input.csv);
  } catch (error) {
    throw new ApiError("validacion", error instanceof Error ? error.message : "No se pudo leer el archivo.");
  }

  const ingresosPorRut = new Map<string, IngresoHechos[]>();
  for (const ingreso of store.ingresosHechos.values()) {
    const rut = normalizarRut(ingreso.tecnico.rut ?? "");
    if (rut && !ingreso.cancelado) ingresosPorRut.set(rut, [...(ingresosPorRut.get(rut) ?? []), ingreso]);
  }
  const seleccionar = input.confirmarFilas ? new Set(input.confirmarFilas) : null;
  const objetivos = new Map<string, number>();
  const asociadas = filas.map(({ fila, entrega, error }) => {
    if (!entrega) return { fila, error };
    const { ingresoId, rut, tipo } = entrega;
    const rutNormalizado = rut ? normalizarRut(rut) : null;
    const coincidencias = rutNormalizado ? ingresosPorRut.get(rutNormalizado) ?? [] : [];
    const ingreso = ingresoId ? store.ingresosHechos.get(ingresoId) : coincidencias.length === 1 ? coincidencias[0] : undefined;
    if (!ingreso || ingreso.cancelado || (rut && (!rutNormalizado || normalizarRut(ingreso.tecnico.rut ?? "") !== rutNormalizado))) {
      return { fila, entrega, error: "No se pudo asociar a un ingreso vigente único. Revisa el ID y el RUT." };
    }
    const tarea = ingreso.tareas[tipo === "epp" ? "epp" : "herr"];
    const solicitud = tarea.solicitudId ? store.solicitudesHechos.get(tarea.solicitudId) : undefined;
    const linea = solicitud?.lineas.find((l) => l.id === tarea.lineaId && l.ingresoId === ingreso.id);
    if (!solicitud || !linea || solicitud.tipo !== tipo || solicitud.estado === "anulada") {
      return { fila, entrega, error: "No hay una solicitud vigente para ese técnico y tipo." };
    }
    const clave = `${ingreso.id}:${tipo}`;
    objetivos.set(clave, (objetivos.get(clave) ?? 0) + 1);
    return { fila, entrega, clave, objetivo: { ingreso, solicitud, linea } };
  });

  // Validar todas las filas contra el mismo estado, antes de aplicar cualquier cambio.
  const resultados = asociadas.map(({ fila, entrega, error, clave, objetivo }): ResultadoEntrega => {
    const base = { fila, tipo: entrega?.tipo, estado: entrega?.estado, fecha: entrega?.fecha, tecnico: objetivo?.ingreso.tecnico.nombre };
    if (!entrega || !objetivo || !clave) return { ...base, resultado: "invalida", mensaje: error ?? "Fila inválida." };
    if (objetivos.get(clave)! > 1) return { ...base, resultado: "invalida", mensaje: "Hay más de una fila para este técnico y tipo. Deja un único estado de entrega." };
    const { ingreso, solicitud, linea } = objetivo;
    if (entrega.fecha < ingreso.preAviso || entrega.fecha > store.hoy) {
      return { ...base, resultado: "invalida", mensaje: "La fecha debe estar entre el preaviso y la fecha de corte." };
    }
    if (linea.entregadaEl || (entrega.estado === "parcial" && linea.entregaParcialEl && entrega.fecha <= linea.entregaParcialEl)) {
      return { ...base, resultado: "sin_cambios", mensaje: "Traza ya tiene esta entrega o un estado más avanzado." };
    }
    if (entrega.estado === "completa" && linea.entregaParcialEl && entrega.fecha < linea.entregaParcialEl) {
      return { ...base, resultado: "invalida", mensaje: "La entrega completa no puede ser anterior a la parcial registrada." };
    }
    const motivos = motivosBloqueo(entrega.tipo, ingreso);
    if (!estaAbierta(solicitud.estado) || motivos.length) {
      return { ...base, resultado: "bloqueada", mensaje: textoBloqueos(motivos) || "La solicitud está cerrada." };
    }
    // Suite debe estar confirmada al importar; su fecha de registro en Traza puede ser posterior
    // a la entrega real consignada en un archivo histórico.
    const deps = entrega.tipo === "herramientas" ? [ingreso.tareas.epp.cerradaEl, ingreso.tareas.caemPr.cerradaEl] : [];
    if (deps.some((f) => f && f > entrega.fecha)) {
      return { ...base, resultado: "invalida", mensaje: "La fecha es anterior a la entrega de EPP o a la aprobación del CAEM práctico." };
    }
    return { ...base, resultado: "aplicable", mensaje: "Entrega confirmada por el archivo." };
  });
  if (seleccionar) resultados.forEach((r, i) => {
    if (!seleccionar.has(r.fila) || r.resultado !== "aplicable") return;
    const { objetivo, entrega } = asociadas[i];
    aplicar(objetivo!, entrega!.estado, entrega!.fecha);
    r.resultado = "aplicada";
  });
  return seleccionar ? resultados.filter((r) => seleccionar.has(r.fila)) : resultados;
}
