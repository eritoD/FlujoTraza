import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useSesion } from "@/app/SesionContext";
import { Boton } from "@/components/Boton";
import { EstadoCarga, mensajeDeError } from "@/components/EstadoCarga";
import { Panel } from "@/components/Panel";
import { Vacio } from "@/components/Vacio";
import type { CasoAcreditacion, VentanaFolio } from "@/domain/acreditacion";
import { AREA_DE_ROL, AREA_POR_ID, TAREAS } from "@/domain/constantes";
import { fmt } from "@/domain/fechas";
import { resolverDotacion } from "@/domain/solicitudes";
import type { AreaId, Ingreso } from "@/domain/types";
import { useAcreditacion, useCerrarTarea, useContexto, useEventoAcreditacion, useIngresos, useRegistrarAltaSistema } from "@/services/queries";

export default function PreavisosPage({ area }: { area?: AreaId }) {
  const { sesion } = useSesion();
  const areaId = area ?? AREA_DE_ROL[sesion.rol] ?? "proyectos";
  const datos = useAcreditacion();
  const ingresos = useIngresos();
  const ctx = useContexto().data;
  const casos = datos.data?.casos.filter((c) => datos.data?.avisos.some((a) => a.casoId === c.id && a.areaId === areaId));
  return <main className="wrap view" style={{ paddingTop: 16 }}>
    <Panel titulo={`Preavisos y compromisos · ${AREA_POR_ID[areaId].nombre}`} bajada="Puedes empezar desde la selección. Una fecha tentativa no es una fecha de ingreso confirmada.">
      {datos.isError || ingresos.isError ? <EstadoCarga error={datos.error ?? ingresos.error} onReintentar={() => { void datos.refetch(); void ingresos.refetch(); }} />
        : !datos.data || !ingresos.data || !ctx ? <EstadoCarga />
        : !casos?.length ? <Vacio>No hay preavisos para esta área todavía.</Vacio>
        : <p>{casos.length} {casos.length === 1 ? "caso visible" : "casos visibles"}. Revisa el cierre del folio y confirma una fecha para tu área.</p>}
    </Panel>
    {casos?.map((c) => (
      <CasoArea key={`${c.id}:${areaId}`} caso={c} areaId={areaId} hoy={ctx?.hoy ?? ""} puedeActuar={ctx?.personas.some((p) => p.id === sesion.personaId && p.areaId === areaId) ?? false}
        ingreso={ingresos.data?.find((i) => i.id === c.ingresoId)}
        ventana={datos.data?.ventanas.find((v) => v.id === c.ventanaId)}
        dotacion={areaId === "logistica" && ctx && !c.ingresoId ? (["epp", "herramientas"] as const).flatMap((tipo) =>
          resolverDotacion(ctx.dotaciones, tipo, c.cargo, c.proyectoId).map((i) => ({
            ...i, nombre: ctx.catalogo.find((item) => item.id === i.itemId)?.nombre ?? i.itemId,
          }))) : []}
        avisos={datos.data?.avisos.filter((a) => a.casoId === c.id && a.areaId === areaId).map((a) => a.texto) ?? []}
      />
    ))}
  </main>;
}

function CasoArea({ caso, areaId, puedeActuar, hoy, ingreso, ventana, avisos, dotacion }: {
  caso: CasoAcreditacion; areaId: AreaId; puedeActuar: boolean; hoy: string; ingreso?: Ingreso; ventana?: VentanaFolio;
  avisos: string[]; dotacion: { itemId: string; nombre: string; cantidad: number }[];
}) {
  const accion = useEventoAcreditacion();
  const correo = useCerrarTarea();
  const alta = useRegistrarAltaSistema();
  const compromiso = caso.compromisos.find((p) => p.areaId === areaId)?.fecha ?? "";
  const [fechaEditada, setFecha] = useState<string>();
  const [error, setError] = useState("");
  const fecha = fechaEditada ?? compromiso;
  const tareas = ingreso ? TAREAS.filter((t) => t.areaId === areaId) : [];
  const editable = puedeActuar && !caso.cancelado && areaId !== "acreditacion";
  const ocupado = accion.isPending || correo.isPending || alta.isPending;
  const ejecutar = async (fn: () => Promise<unknown>) => {
    setError("");
    try { await fn(); } catch (e) { setError(mensajeDeError(e)); }
  };
  const guardar = (e: FormEvent) => {
    e.preventDefault();
    if (fecha) void ejecutar(async () => {
      await accion.mutateAsync({ tipo: "compromiso", id: caso.id, areaId, fecha });
      setFecha(undefined);
    });
  };
  return (
    <Panel titulo={caso.nombre} bajada={`${caso.mandante} · ${caso.cancelado ? "Selección descartada" : caso.fechaIngreso ? `Ingreso confirmado: ${fmt(caso.fechaIngreso)}` : `Ingreso por confirmar${caso.fechaTentativa ? ` · Tentativo: ${fmt(caso.fechaTentativa)}` : ""}`}`}>
      {ventana && <p><b>Ventana de folio:</b> {fmt(ventana.apertura)} a {fmt(ventana.cierre)}.</p>}
      <ul>{[...new Set(avisos)].slice(0, 5).map((aviso) => <li key={aviso}>{aviso}</li>)}</ul>
      {!caso.cancelado && dotacion.length > 0 && <details>
        <summary>Dotación prevista por cargo · no asignada</summary>
        <p>Puedes preparar esta dotación. La asignación y la entrega requieren una cuenta Traza Suite confirmada.</p>
        <ul>{dotacion.map((i, k) => <li key={`${i.itemId}-${k}`}>{i.cantidad} × {i.nombre}</li>)}</ul>
      </details>}
      {tareas.length > 0 && ingreso && <details>
        <summary>Fechas objetivo y tareas de mi área</summary>
        <ul>{tareas.map((t) => <li key={t.id}>
          {t.nombre}: {ingreso.tareas[t.id].cerradaEl ? `completada el ${fmt(ingreso.tareas[t.id].cerradaEl)}` : `objetivo ${fmt(ingreso.tareas[t.id].plazo)}`}
          {puedeActuar && !ingreso.tareas[t.id].cerradaEl && (t.id === "asig" || t.id === "reserva" || t.id === "entrega" || t.id === "cel") && <>{" "}
            <Boton pequeno disabled={ocupado || Boolean(ingreso.tareas[t.id].bloqueadaPor.length)}
              onClick={() => void ejecutar(() => correo.mutateAsync({ ingresoId: ingreso.id, tareaDefId: t.id }))}>Confirmar completada</Boton>
          </>}
        </li>)}</ul>
      </details>}
      {areaId === "ti" && ingreso && <div>
        <p><b>Correo:</b> {ingreso.tareas.cuenta.cerradaEl ? "Confirmado" : ingreso.tareas.contrato.cerradaEl ? "Pendiente" : "Pendiente de contrato"} · <b>Alta en el sistema:</b> {ingreso.tareas.cuenta.altaSistemaEl || ingreso.tareas.suite.cerradaEl ? "Confirmada" : "Pendiente"}.</p>
        {puedeActuar && !ingreso.tareas.cuenta.cerradaEl && <Boton pequeno disabled={ocupado || !ingreso.tareas.contrato.cerradaEl}
          onClick={() => void ejecutar(() => correo.mutateAsync({ ingresoId: ingreso.id, tareaDefId: "cuenta" }))}>Confirmar correo creado</Boton>}{" "}
        {puedeActuar && !ingreso.tareas.cuenta.altaSistemaEl && !ingreso.tareas.suite.cerradaEl && <Boton pequeno disabled={ocupado}
          onClick={() => void ejecutar(() => alta.mutateAsync(ingreso.id))}>Confirmar alta en sistema</Boton>}
      </div>}
      {compromiso && <p><b>Compromiso de mi área:</b> {fmt(compromiso)}.</p>}
      {editable && <form onSubmit={guardar}>
        <label htmlFor={`fecha-${caso.id}`}>Confirmar fecha de mi área </label>
        <input id={`fecha-${caso.id}`} type="date" required min={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} />{" "}
        <Boton pequeno type="submit" disabled={ocupado || !fecha || fecha === compromiso}>Guardar compromiso</Boton>
      </form>}
      {error && <p role="alert">{error}</p>}
      {caso.ingresoId && <p><Link to={`/rrhh/personas/${encodeURIComponent(caso.ingresoId)}`}>Ver ficha del ingreso</Link></p>}
    </Panel>
  );
}
