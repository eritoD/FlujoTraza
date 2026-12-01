import { useState } from "react";
import { Boton } from "@/components/Boton";
import { EstadoCarga } from "@/components/EstadoCarga";
import { Panel } from "@/components/Panel";
import type { DatosAcreditacion, EventoAcreditacion } from "@/domain/acreditacion";
import { CARGOS_VALIDOS } from "@/domain/constantes";
import { normalizarRut } from "@/domain/rrhh";
import type { Proyecto } from "@/domain/types";
import { useAcreditacion, useContexto, useEventoAcreditacion, useIngresos } from "@/services/queries";
import { CalendarioFolios, Fecha } from "./CalendarioFolios";
import { CalendarioTrabajo } from "./CalendarioTrabajo";
import { ListaCasos } from "./ListaCasos";
import { ResumenAcreditacion } from "./ResumenAcreditacion";
import { DetalleCaso } from "./DetalleCaso";
import { CampoEvento, FormularioEvento, requerido, valor, type EnviarEvento } from "./FormularioEvento";
import { claveMandante, resumenCasos, type FiltroCasos } from "./modelo";
import css from "./acreditacion.module.css";

export default function AcreditacionPage() {
  const acreditacion = useAcreditacion();
  const contexto = useContexto();
  const ingresos = useIngresos();
  const mutacion = useEventoAcreditacion();
  const [casoId, setCasoId] = useState("");
  const [filtro, setFiltro] = useState<FiltroCasos>("todos");
  const [pestana, setPestana] = useState<"calendario" | "casos" | "folios">(() => {
    const vista = new URLSearchParams(window.location.search).get("vista");
    return vista === "casos" || vista === "folios" ? vista : "calendario";
  });

  if (!acreditacion.data || !contexto.data) {
    return (
      <EstadoCarga
        texto="Cargando Acreditación…"
        error={acreditacion.error ?? contexto.error}
        onReintentar={() => { void acreditacion.refetch(); void contexto.refetch(); }}
      />
    );
  }

  const { casos, ventanas, avisos } = acreditacion.data;
  const { hoy, proyectos } = contexto.data;
  const mandantes = [...new Map([...casos, ...ventanas].map(({ mandante }) => [claveMandante(mandante), mandante])).values()]
    .sort((a, b) => a.localeCompare(b, "es-CL"));
  const activo = casos.find((c) => c.id === casoId) ?? casos[0];
  const ingreso = activo?.ingresoId ? ingresos.data?.find((i) => i.id === activo.ingresoId) : undefined;
  const enviar = mutacion.mutateAsync;
  const resumen = resumenCasos(casos, ventanas, hoy, contexto.data.feriados);

  async function registrarPreliminar(evento: EventoAcreditacion) {
    const datos = await enviar(evento);
    if (evento.tipo === "seleccionar") {
      const nuevo = datos.casos.find((c) => !c.cancelado && normalizarRut(c.rut) === evento.rut);
      if (nuevo) setCasoId(nuevo.id);
    }
  }

  return (
    <section className={`view ${css.vista}`}>
      <header className={css.cabecera}>
        <div>
          <h1>Acreditación</h1>
          <p>Planifica ingresos, coordina a las áreas y sigue el folio hasta el resultado del mandante.</p>
        </div>
        <div className={css.corte}>Corte <Fecha fecha={hoy} /></div>
      </header>

      <datalist id="acreditacion-mandantes">
        {mandantes.map((m) => <option key={m} value={m} />)}
      </datalist>

      <ResumenAcreditacion
        datos={[
          { etiqueta: "Casos activos", valor: resumen.activos, ayuda: "En proceso hoy", filtro: () => setFiltro("todos"), activo: filtro === "todos" },
          { etiqueta: "Requieren acción", valor: resumen.porAccion, ayuda: "Faltan datos o carga", nivel: "warn", filtro: () => setFiltro("accion"), activo: filtro === "accion" },
          { etiqueta: "Folio por cerrar", valor: resumen.cierranPronto, ayuda: "Cierran en 2 días hábiles o menos", nivel: "crit", filtro: () => setFiltro("accion"), activo: false },
          { etiqueta: "En el mandante", valor: resumen.enMandante, ayuda: "Esperando respuesta", filtro: () => setFiltro("mandante"), activo: filtro === "mandante" },
          { etiqueta: "Días perdidos", valor: resumen.tiempoPerdido, ayuda: "Listos sin acreditar (días háb.)", nivel: "crit" },
        ]}
      />

      <div className={css.pestanas} role="tablist" aria-label="Vistas de Acreditación">
        <button type="button" role="tab" aria-selected={pestana === "calendario"} onClick={() => setPestana("calendario")}>Calendario</button>
        <button type="button" role="tab" aria-selected={pestana === "casos"} onClick={() => setPestana("casos")}>Casos</button>
        <button type="button" role="tab" aria-selected={pestana === "folios"} onClick={() => setPestana("folios")}>Ventanas de folio</button>
      </div>

      {pestana === "calendario" ? (
        <CalendarioTrabajo
          casos={casos} ventanas={ventanas} ingresos={ingresos.data ?? []} mandantes={mandantes} hoy={hoy}
          feriados={contexto.data.feriados} onAbrirCaso={(id) => { setCasoId(id); setFiltro("todos"); setPestana("casos"); }}
        />
      ) : pestana === "folios" ? (
        <CalendarioFolios ventanas={ventanas} mandantes={mandantes} hoy={hoy} ocupado={mutacion.isPending} enviar={enviar} />
      ) : (
        <div className={css.maestro}>
          <aside className={css.lateral}>
            <details className={css.desplegable} open={casos.length === 0 ? true : undefined}>
              <summary>+ Nuevo ingreso</summary>
              <IngresoPreliminar proyectos={proyectos} casos={casos} hoy={hoy} ocupado={mutacion.isPending} enviar={registrarPreliminar} />
            </details>
            <ListaCasos
              casos={casos} ventanas={ventanas} ingresos={ingresos.data ?? []} activoId={activo?.id} hoy={hoy}
              feriados={contexto.data.feriados} ocupado={mutacion.isPending} filtro={filtro} onFiltro={setFiltro} onElegir={setCasoId}
            />
          </aside>
          <div className={css.detalle}>
            {activo ? (
              <DetalleCaso
                key={activo.id} caso={activo} ventanas={ventanas}
                avisos={avisos.filter((aviso) => aviso.casoId === activo.id)}
                proyecto={proyectos.find((p) => p.id === activo.proyectoId)?.nombre ?? activo.proyectoId}
                hoy={hoy} feriados={contexto.data.feriados} ingreso={ingreso} errorIngresos={ingresos.error}
                reintentarIngresos={() => { void ingresos.refetch(); }}
                ocupado={mutacion.isPending} enviar={enviar}
              />
            ) : <p className="sub">Elige un caso de la lista o registra un nuevo ingreso.</p>}
          </div>
        </div>
      )}
    </section>
  );
}

function IngresoPreliminar({
  proyectos, casos, hoy, enviar, ocupado,
}: {
  proyectos: Proyecto[];
  casos: DatosAcreditacion["casos"];
  hoy: string;
  enviar: EnviarEvento;
  ocupado: boolean;
}) {
  return (
    <>
      <p className="sub">Puedes coordinar con las áreas antes de confirmar el ingreso. La ficha de RRHH y sus tareas se crean al confirmar la fecha.</p>
      <FormularioEvento
        etiqueta="Nuevo ingreso preliminar" boton="Registrar selección" enviar={enviar} ocupado={ocupado}
        primario limpiarAlGuardar exito="Ingreso preliminar registrado." bloqueado={!proyectos.length}
        evento={(datos) => {
          const nombre = requerido(datos, "nombre", "Indica el nombre completo.");
          const rut = normalizarRut(valor(datos, "rut"));
          if (!rut) throw new Error("Ingresa un RUT válido con su dígito verificador.");
          if (casos.some((c) => !c.cancelado && normalizarRut(c.rut) === rut)) throw new Error("Ya existe un caso de acreditación vigente con ese RUT.");
          const cargo = CARGOS_VALIDOS.find((c) => c === valor(datos, "cargo"));
          if (!cargo) throw new Error("Elige un cargo válido.");
          const proyectoId = valor(datos, "proyectoId");
          if (!proyectos.some((p) => p.id === proyectoId)) throw new Error("Elige un proyecto válido.");
          const mandante = requerido(datos, "mandante", "Indica el mandante o plataforma.");
          const fechaTentativa = valor(datos, "fechaTentativa") || undefined;
          return { tipo: "seleccionar", nombre, rut, cargo, proyectoId, mandante, fechaTentativa };
        }}
      >
        <CampoEvento etiqueta="Nombre completo">
          {(id) => <input id={id} name="nombre" required autoComplete="off" />}
        </CampoEvento>
        <CampoEvento etiqueta="RUT">
          {(id) => <input id={id} name="rut" required placeholder="12.345.678-5" autoComplete="off" />}
        </CampoEvento>
        <CampoEvento etiqueta="Cargo">
          {(id) => (
            <select id={id} name="cargo" required defaultValue="">
              <option value="" disabled>Elige un cargo</option>
              {CARGOS_VALIDOS.map((cargo) => <option key={cargo}>{cargo}</option>)}
            </select>
          )}
        </CampoEvento>
        <CampoEvento etiqueta="Proyecto">
          {(id) => (
            <select id={id} name="proyectoId" required defaultValue="">
              <option value="" disabled>{proyectos.length ? "Elige un proyecto" : "No hay proyectos disponibles"}</option>
              {proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          )}
        </CampoEvento>
        <CampoEvento etiqueta="Mandante o plataforma del ingreso">
          {(id) => <input id={id} name="mandante" list="acreditacion-mandantes" required />}
        </CampoEvento>
        <CampoEvento etiqueta="Fecha tentativa de ingreso (opcional)">
          {(id) => <input id={id} name="fechaTentativa" type="date" min={hoy} />}
        </CampoEvento>
      </FormularioEvento>
    </>
  );
}
