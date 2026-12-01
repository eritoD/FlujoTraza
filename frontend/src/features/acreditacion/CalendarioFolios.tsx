import { useState } from "react";
import { Chip } from "@/components/Chip";
import { Panel } from "@/components/Panel";
import type { VentanaFolio } from "@/domain/acreditacion";
import { CampoEvento, FormularioEvento, requerido, type EnviarEvento } from "./FormularioEvento";
import { claveMandante, ESTADO_VENTANA, estadoVentana, fechaVisible, ventanasDelMes } from "./modelo";
import css from "./acreditacion.module.css";

export function Fecha({ fecha }: { fecha: string }) {
  return <time dateTime={fecha}>{fechaVisible(fecha)}</time>;
}

export function CalendarioFolios({
  ventanas, mandantes, hoy, enviar, ocupado,
}: {
  ventanas: VentanaFolio[];
  mandantes: string[];
  hoy: string;
  enviar: EnviarEvento;
  ocupado: boolean;
}) {
  const [filtro, setFiltro] = useState("");
  const [mes, setMes] = useState("");
  const visibles = ventanasDelMes(ventanas.filter((v) => !filtro || claveMandante(v.mandante) === filtro), mes);

  return (
    <Panel
      titulo="Calendario de folios"
      bajada="Agenda de aperturas y cierres registrados por mandante o plataforma."
      cuerpoClassName={css.pila}
    >
      <div className={css.filtros}>
        <CampoEvento etiqueta="Mandante o plataforma">
          {(id) => (
            <select id={id} value={filtro} onChange={(e) => setFiltro(e.target.value)}>
              <option value="">Todos los mandantes</option>
              {mandantes.map((m) => <option key={m} value={claveMandante(m)}>{m}</option>)}
            </select>
          )}
        </CampoEvento>
        <CampoEvento etiqueta="Mes (opcional)">
          {(id) => <input id={id} type="month" value={mes} onChange={(e) => setMes(e.target.value)} />}
        </CampoEvento>
      </div>
      {visibles.length ? (
        <ul className={css.listaVentanas} aria-label="Ventanas de folio">
          {visibles.map((v) => {
            const estado = ESTADO_VENTANA[estadoVentana(v, hoy)];
            return (
              <li key={v.id}>
                <div className={css.fila}>
                  <strong>{v.mandante}</strong>
                  <Chip nivel={estado.nivel}>{estado.texto}</Chip>
                </div>
                <dl className={css.datos}>
                  <div><dt>Apertura</dt><dd><Fecha fecha={v.apertura} /></dd></div>
                  <div><dt>Cierre</dt><dd><Fecha fecha={v.cierre} /></dd></div>
                </dl>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="sub">{ventanas.length ? "No hay ventanas para los filtros elegidos." : "Todavía no hay ventanas registradas."}</p>
      )}

      <details className={css.desplegable}>
        <summary>Registrar una ventana</summary>
        <p className="sub">Registra las fechas informadas por la plataforma. No se repiten automáticamente.</p>
        <FormularioEvento
          etiqueta="Registrar ventana" boton="Guardar ventana" enviar={enviar} ocupado={ocupado}
          limpiarAlGuardar exito="Ventana registrada."
          evento={(datos) => {
            const mandante = requerido(datos, "mandante", "Indica el mandante o plataforma.");
            const apertura = requerido(datos, "apertura", "Indica la fecha de apertura.");
            const cierre = requerido(datos, "cierre", "Indica la fecha de cierre.");
            if (cierre < apertura) throw new Error("El cierre no puede ser anterior a la apertura.");
            return { tipo: "crear_ventana", mandante, apertura, cierre };
          }}
        >
          <CampoEvento etiqueta="Mandante o plataforma de la ventana">
            {(id) => <input id={id} name="mandante" list="acreditacion-mandantes" required />}
          </CampoEvento>
          <CampoEvento etiqueta="Apertura">
            {(id) => <input id={id} name="apertura" type="date" required />}
          </CampoEvento>
          <CampoEvento etiqueta="Cierre">
            {(id) => <input id={id} name="cierre" type="date" required />}
          </CampoEvento>
        </FormularioEvento>
      </details>
    </Panel>
  );
}
