import { DOCUMENTOS_MINIMOS, type CasoAcreditacion, type VentanaFolio } from "@/domain/acreditacion";
import { sumarDias } from "@/domain/fechas";
import type { Ingreso } from "@/domain/types";

const TODOS = DOCUMENTOS_MINIMOS.map((d) => d.id);

/**
 * Casos y folios de demostración para que Acreditación se vea con trabajo real. Solo se usa en la app,
 * nunca en las pruebas. Las fechas son relativas a `hoy` para que el calendario siempre tenga plazos cercanos.
 */
export function sembrarAcreditacion(hoy: string, ingresos: Ingreso[]): { casos: CasoAcreditacion[]; ventanas: VentanaFolio[] } {
  const d = (n: number) => sumarDias(hoy, n);
  const ventanas: VentanaFolio[] = [
    { id: "folio-1", mandante: "Entel", apertura: d(-3), cierre: d(6) },
    { id: "folio-2", mandante: "Entel", apertura: d(11), cierre: d(20) },
    { id: "folio-3", mandante: "Claro", apertura: d(-1), cierre: d(15) },
    { id: "folio-4", mandante: "Movistar", apertura: d(4), cierre: d(8) },
    { id: "folio-5", mandante: "Movistar", apertura: d(19), cierre: d(28) },
  ];
  const base = (id: string, nombre: string, rut: string, mandante: string, resto: Partial<CasoAcreditacion>): CasoAcreditacion => ({
    id, nombre, rut, cargo: "Técnico instalador", proyectoId: "ftth-norte", mandante,
    estado: "seleccionado", estadoFolio: "pendiente", compromisos: [], historial: [{ fecha: hoy, texto: "Caso de demostración." }],
    validacionMandante: { resultado: "pendiente" }, documentosEntregados: [],
    preocupacional: { fecha: hoy, resultado: "pendiente" }, fechasMandante: {}, ...resto,
  });

  const casos: CasoAcreditacion[] = [
    base("ac-d1", "Marcelo Tapia", "17.482.119-3", "Entel", { fechaTentativa: d(11), documentosEntregados: TODOS.slice(0, 2) }),
    base("ac-d2", "Camila Rojas", "18.230.554-K", "Claro", {
      fechaTentativa: d(18), validacionMandante: { resultado: "aprobada", fecha: d(-2) }, documentosEntregados: TODOS,
    }),
    base("ac-d3", "Iván Carrasco", "16.907.223-1", "Movistar", {
      fechaTentativa: d(8), validacionMandante: { resultado: "aprobada", fecha: d(-1) }, preocupacional: { fecha: d(-2), resultado: "aprobado" },
      documentosEntregados: TODOS.slice(0, 4), compromisos: [{ areaId: "rrhh", fecha: d(5) }],
    }),
    base("ac-d4", "Pía Escobar", "19.115.678-4", "Entel", { fechaTentativa: d(30) }),
    base("ac-d5", "Tomás Vergara", "15.774.390-6", "Claro", {
      fechaTentativa: d(13), validacionMandante: { resultado: "rechazada", fecha: d(-1), nota: "Antecedentes no compatibles" },
    }),
  ];

  const futuros = ingresos.filter((i) => !i.cancelado && i.diaD >= hoy).slice(0, 3);
  const pasados = ingresos.filter((i) => !i.cancelado && i.diaD < hoy && i.diaD >= d(-10));
  const vinculo = (i: Ingreso, id: string, mandante: string, ventanaId: string, resto: Partial<CasoAcreditacion>) =>
    base(id, i.tecnico.nombre, i.tecnico.rut, mandante, {
      cargo: i.tecnico.cargo, proyectoId: i.proyectoId, estado: "confirmado", ingresoId: i.id, fechaIngreso: i.diaD, ventanaId,
      validacionMandante: { resultado: "aprobada", fecha: d(-6) }, preocupacional: { ...i.tecnico.preocupacional },
      documentosEntregados: TODOS, expedienteListo: true, docsCompletosEl: d(-5), ...resto,
    });

  futuros.forEach((i, n) => casos.push(vinculo(i, `ac-d${6 + n}`, n === 2 ? "Claro" : "Entel", n === 2 ? "folio-3" : "folio-1", {})));
  if (pasados[0]) casos.push(vinculo(pasados[0], "ac-d9", "Entel", "folio-1", {
    estadoFolio: "en_auditoria", fechasMandante: { enviadoEl: d(-2), respuestaEsperadaEl: d(3) },
  }));
  if (pasados[1]) casos.push(vinculo(pasados[1], "ac-d10", "Claro", "folio-3", {
    estadoFolio: "observado", motivo: "Falta la firma del contrato en el anexo", fechasMandante: { enviadoEl: d(-5), respuestaEl: d(-1) },
    expedienteListo: false,
  }));
  if (pasados[2]) casos.push(vinculo(pasados[2], "ac-d11", "Entel", "folio-1", {
    estadoFolio: "acreditado", fechasMandante: { enviadoEl: d(-6), respuestaEl: d(-3) },
  }));
  return { casos, ventanas };
}
