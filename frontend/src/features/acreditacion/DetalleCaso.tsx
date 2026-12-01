import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Chip } from "@/components/Chip";
import { EstadoCarga } from "@/components/EstadoCarga";
import { Panel } from "@/components/Panel";
import type { AvisoAcreditacion, CasoAcreditacion, VentanaFolio } from "@/domain/acreditacion";
import { AREAS, AREA_POR_ID } from "@/domain/constantes";
import { esHabil } from "@/domain/fechas";
import type { AreaId, Ingreso } from "@/domain/types";
import { rutaFicha } from "@/features/rrhh/comun/apoyo";
import { Fecha } from "./CalendarioFolios";
import { PasosCaso } from "./PasosCaso";
import { FechasMandante, ValidacionDocumentos } from "./ValidacionDocumentos";
import { CampoEvento, FormularioEvento, requerido, valor, type EnviarEvento } from "./FormularioEvento";
import {
  accionesDeCaso, AREAS_COMPROMISO, bloqueosDeCarga, compromisosFueraDeVentana, cursosDeIngreso, ESTADO_FOLIO, ESTADO_VENTANA,
  estadoVentana, fechaVisible, pasosDeCaso, resultadoMandante, resultadoPreocupacional, siguientePaso, superaCierre, ventanasDelCaso,
} from "./modelo";
import css from "./acreditacion.module.css";

interface DetalleProps {
  caso: CasoAcreditacion;
  ventanas: VentanaFolio[];
  avisos: AvisoAcreditacion[];
  proyecto: string;
  hoy: string;
  feriados: string[];
  ingreso?: Ingreso;
  errorIngresos?: unknown;
  reintentarIngresos: () => void;
  enviar: EnviarEvento;
  ocupado: boolean;
}

type AccionProps = Pick<DetalleProps, "caso" | "enviar" | "ocupado">;

export function DetalleCaso({
  caso, ventanas, avisos, proyecto, hoy, feriados, ingreso, errorIngresos, reintentarIngresos, ocupado, enviar,
}: DetalleProps) {
  const estado = ESTADO_FOLIO[caso.estadoFolio];
  const acciones = accionesDeCaso(caso, ingreso);
  const asociada = ventanas.find((v) => v.id === caso.ventanaId);
  const candidatas = ventanasDelCaso(caso, ventanas);
  const vinculables = candidatas.filter((v) => v.id !== caso.ventanaId && estadoVentana(v, hoy) !== "cerrada");
  const estadoAsociada = asociada ? ESTADO_VENTANA[estadoVentana(asociada, hoy)] : undefined;
  const tardios = compromisosFueraDeVentana(caso.compromisos, asociada);
  const requisitos = acciones.cargar ? bloqueosDeCarga(caso, asociada, hoy, ingreso) : [];
  const props = { caso, ocupado, enviar };
  const pasos = pasosDeCaso(caso, ingreso);
  const siguiente = siguientePaso(caso, pasos);
  const faltaParaConfirmar = [
    resultadoMandante(caso) !== "aprobada" && "El mandante debe aprobar a la persona.",
    resultadoPreocupacional(caso) !== "aprobado" && "El preocupacional debe estar aprobado.",
  ].filter((x): x is string => !!x);

  return (
    <Panel
      titulo={caso.nombre}
      bajada={`${caso.rut} · ${caso.cargo} · ${proyecto} · ${caso.mandante}`}
      acciones={
        <div className={css.insignias}>
          <Chip nivel={caso.cancelado || ingreso?.cancelado ? "crit" : "neutral"}>
            {caso.cancelado || ingreso?.cancelado
              ? caso.estado === "seleccionado" ? "Selección descartada" : "Ingreso cancelado"
              : caso.estado === "confirmado" ? "Ingreso confirmado" : "Selección preliminar"}
          </Chip>
          <Chip nivel={estado.nivel}>{estado.texto}</Chip>
        </div>
      }
      cuerpoClassName={css.pila}
    >
      <PasosCaso pasos={pasos} />
      <div className={css.siguiente} data-nivel={siguiente.nivel} role="status">
        <strong>{siguiente.titulo}</strong>
        <span>{siguiente.detalle}</span>
      </div>
      <div className={css.columnas}>
        <Bloque titulo="Validación y documentos">
          <ValidacionDocumentos caso={caso} editable={acciones.expediente || caso.estado === "seleccionado" && !caso.cancelado} hoy={hoy} ocupado={ocupado} enviar={enviar} />
        </Bloque>

        <Bloque titulo="Fechas con el mandante">
          <FechasMandante caso={caso} editable={acciones.expediente} hoy={hoy} feriados={feriados} ocupado={ocupado} enviar={enviar} />
        </Bloque>

        <Bloque titulo="Ingreso">
          <dl className={css.datos}>
            <div><dt>Fecha tentativa</dt><dd>{caso.fechaTentativa ? <Fecha fecha={caso.fechaTentativa} /> : "Sin definir"}</dd></div>
            <div><dt>Fecha confirmada</dt><dd>{caso.fechaIngreso ? <Fecha fecha={caso.fechaIngreso} /> : "Sin confirmar"}</dd></div>
          </dl>
          {caso.estado === "confirmado" && caso.ingresoId && <Link to={rutaFicha(caso.ingresoId)} className="btn sm">Abrir ficha RRHH</Link>}
          {acciones.confirmar && (
            <>
            {faltaParaConfirmar.length > 0 && <ul className={css.aviso} aria-label="Requisitos para confirmar">{faltaParaConfirmar.map((r) => <li key={r}>{r}</li>)}</ul>}
            <FormularioEvento
              etiqueta="Confirmar ingreso" boton="Confirmar fecha y crear ingreso" primario ocupado={ocupado} enviar={enviar}
              bloqueado={faltaParaConfirmar.length > 0}
              evento={(datos) => {
                const fechaIngreso = requerido(datos, "fechaIngreso", "Indica la fecha de ingreso.");
                if (!esHabil(fechaIngreso, feriados)) throw new Error("La fecha de ingreso debe ser un día hábil.");
                return { tipo: "confirmar", id: caso.id, fechaIngreso };
              }}
            >
              <CampoEvento etiqueta="Fecha de ingreso a confirmar">
                {(id) => <input id={id} name="fechaIngreso" type="date" min={hoy} defaultValue={caso.fechaTentativa ?? ""} required />}
              </CampoEvento>
            </FormularioEvento>
            </>
          )}
          {acciones.descartar && (
            <details className={css.desplegable}>
              <summary>Descartar selección preliminar</summary>
              <p className="sub">Solo se descarta este caso preliminar. No se crea ni se cancela una ficha de RRHH. El motivo quedará en el historial.</p>
              <FormularioEvento
                etiqueta="Descartar selección preliminar" boton="Descartar este caso preliminar" ocupado={ocupado} enviar={enviar}
                evento={(datos) => ({
                  tipo: "descartar", id: caso.id,
                  motivo: requerido(datos, "motivo", "Indica por qué se descarta la selección."),
                })}
              >
                <CampoMotivo etiqueta="Motivo del descarte" />
              </FormularioEvento>
            </details>
          )}
          {caso.cancelado && caso.estado === "seleccionado" && (
            <p className={css.aviso}>Este caso preliminar se descartó y queda disponible solo como registro.</p>
          )}
        </Bloque>

        <Bloque titulo="Ventana de folio">
          {asociada && estadoAsociada ? (
            <>
              <div className={css.fila}>
                <strong>{asociada.mandante}</strong>
                <Chip nivel={estadoAsociada.nivel}>{estadoAsociada.texto}</Chip>
              </div>
              <dl className={css.datos}>
                <div><dt>Apertura</dt><dd><Fecha fecha={asociada.apertura} /></dd></div>
                <div><dt>Cierre del folio</dt><dd><Fecha fecha={asociada.cierre} /></dd></div>
              </dl>
            </>
          ) : <p className="sub">No hay una ventana asociada a este caso.</p>}

          {acciones.vincular && (
            vinculables.length ? (
              <FormularioEvento
                etiqueta="Vincular ventana" boton="Vincular ventana"
                enviar={enviar} ocupado={ocupado}
                evento={(datos) => ({ tipo: "vincular_ventana", id: caso.id, ventanaId: requerido(datos, "ventanaId", "Elige una ventana.") })}
              >
                <CampoVentana ventanas={vinculables} hoy={hoy} etiqueta="Ventana disponible" />
              </FormularioEvento>
            ) : <p className="sub">No hay ventanas abiertas o próximas para este mandante. Puedes registrar una en el calendario.</p>
          )}
          {acciones.reprogramar && (
            vinculables.length ? (
              <details className={css.desplegable}>
                <summary>Reprogramar ventana</summary>
                <FormularioEvento
                  etiqueta="Reprogramar ventana" boton="Reprogramar ventana" enviar={enviar} ocupado={ocupado}
                  limpiarAlGuardar exito="Ventana reprogramada."
                  evento={(datos) => ({
                    tipo: "reprogramar", id: caso.id, ventanaId: requerido(datos, "ventanaId", "Elige otra ventana."),
                    motivo: requerido(datos, "motivo", "Explica por qué se reprograma."),
                  })}
                >
                  <p className={`sub ${css.anchoCompleto}`}>El cambio conserva el caso, el ingreso si ya fue creado, las tareas y el historial.</p>
                  <CampoVentana ventanas={vinculables} hoy={hoy} etiqueta="Nueva ventana" />
                  <CampoMotivo etiqueta="Motivo de reprogramación" />
                </FormularioEvento>
              </details>
            ) : <p className="sub">Para cambiar la ventana, registra otra abierta o próxima de este mandante.</p>
          )}
        </Bloque>

        <Bloque titulo="Compromisos por área">
          <p className="sub">Son las fechas que compromete cada área, no la fecha de ingreso ni el cierre del folio.</p>
          {caso.compromisos.length ? (
            <div className="tbl-wrap">
              <table className={css.tabla}>
                <thead>
                  <tr><th scope="col">Área</th><th scope="col">Fecha comprometida</th><th scope="col">Respecto del cierre</th></tr>
                </thead>
                <tbody>
                  {caso.compromisos.map((c) => (
                    <tr key={c.areaId}>
                      <th scope="row">{AREA_POR_ID[c.areaId].nombre}</th>
                      <td><Fecha fecha={c.fecha} /></td>
                      <td>
                        {tardios.includes(c)
                          ? <Chip nivel="warn">Supera el cierre</Chip>
                          : asociada ? "No supera el cierre" : "Sin ventana"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="sub">Aún no hay compromisos registrados.</p>}
          {!!tardios.length && asociada && (
            <p className={css.aviso}>
              {tardios.map((c) => AREA_POR_ID[c.areaId].nombre).join(", ")}:
              {tardios.length === 1 ? " la fecha comprometida supera" : " las fechas comprometidas superan"} el cierre del <Fecha fecha={asociada.cierre} />.
            </p>
          )}
          {acciones.comprometer && <FormularioCompromiso {...props} ventana={asociada} hoy={hoy} />}
        </Bloque>

        <Bloque titulo="Folio y auditoría">
          {acciones.confirmar && (
            <p className="sub">Puedes verificar la documentación desde ahora. Confirma el ingreso para generar las tareas y habilitar la carga.</p>
          )}
          <dl className={css.datos}>
            <div><dt>Expediente</dt><dd>{caso.expedienteListo ? "Completo" : "Pendiente de confirmar"}</dd></div>
          </dl>
          {acciones.expediente && (
            <FormularioEvento
              key={String(!!caso.expedienteListo)} etiqueta="Estado del expediente" ocupado={ocupado} enviar={enviar}
              boton={caso.expedienteListo ? "Marcar expediente incompleto" : "Marcar todos los documentos como recibidos"}
              evento={() => ({ tipo: "expediente", id: caso.id, listo: !caso.expedienteListo })}
            />
          )}
          {caso.estado === "confirmado" && caso.estadoFolio !== "acreditado" && (
            <>
              <h4>Cursos del ingreso</h4>
              {errorIngresos && !ingreso ? (
                <EstadoCarga error={errorIngresos} onReintentar={reintentarIngresos} />
              ) : !ingreso ? (
                <p className="sub">Todavía no se pudieron verificar los cursos de la ficha de RRHH.</p>
              ) : (
                <ul className={css.listaCompacta}>
                  {cursosDeIngreso(ingreso).map(({ id, nombre, cierre }) => (
                    <li key={id}>
                      <span>{nombre}</span>
                      {cierre ? <Chip nivel="ok">Cerrado · <Fecha fecha={cierre} /></Chip> : <Chip nivel="neutral">Pendiente</Chip>}
                    </li>
                  ))}
                </ul>
              )}
              <p className="sub">La demo exige el cierre de los cuatro cursos de Capacitación; la matriz por mandante aún está por validar.</p>
            </>
          )}
          {acciones.incidencia && (
            <details className={css.desplegable}>
              <summary>Registrar incidencia antes de la carga</summary>
              <p className="sub">Indica el motivo y el área que debe atenderlo, por ejemplo un curso reprobado en Capacitación.</p>
              <FormularioEvento
                etiqueta="Registrar incidencia" boton="Registrar incidencia y avisar" ocupado={ocupado} enviar={enviar}
                limpiarAlGuardar exito="Incidencia registrada y área avisada."
                evento={(datos) => ({
                  tipo: "incidencia", id: caso.id, areaId: areaElegida(datos),
                  motivo: requerido(datos, "motivo", "Describe la incidencia."),
                })}
              >
                <CampoArea />
                <CampoMotivo etiqueta="Motivo de la incidencia" />
              </FormularioEvento>
            </details>
          )}
          {caso.estadoFolio === "observado" && (
            <div className={css.aviso}>
              <p><strong>Auditoría observada.</strong> {caso.motivo ? `Último motivo registrado: ${caso.motivo}` : ""}</p>
              {acciones.cargar && <p>Corrige y vuelve a confirmar el expediente. Puedes reenviarlo en esta ventana si sigue abierta, o reprogramar sin crear otro ingreso.</p>}
            </div>
          )}
          {acciones.cargar && (
            <>
              {requisitos.length > 0 && <ul className={css.aviso} aria-label="Requisitos pendientes para cargar">{requisitos.map((r) => <li key={r}>{r}</li>)}</ul>}
              <FormularioEvento
                etiqueta="Cargar folio" boton={caso.estadoFolio === "observado" ? "Reenviar folio del mismo ingreso" : "Registrar carga e iniciar auditoría"}
                primario ocupado={ocupado} enviar={enviar}
                bloqueado={requisitos.length > 0}
                evento={() => ({ tipo: "cargar", id: caso.id })}
              />
            </>
          )}
          {caso.estadoFolio === "en_auditoria" && <p className="sub">La carga ya se registró. Anota el resultado de la revisión del mandante.</p>}
          {acciones.resolver && <FormularioResultado {...props} />}
          {caso.estadoFolio === "acreditado" && <p className={css.exito}>El mandante aprobó la acreditación.</p>}
        </Bloque>
      </div>

      {!!avisos.length && (
        <Bloque titulo="Avisos a las áreas">
          <ul className={css.listaCompacta}>
            {avisos.map((aviso) => (
              <li key={aviso.id}><strong>{AREA_POR_ID[aviso.areaId].nombre}</strong> <span>{aviso.texto}</span></li>
            ))}
          </ul>
        </Bloque>
      )}

      <Bloque titulo="Historial del caso">
        {caso.historial.length ? (
          <ol className={css.historial}>
            {caso.historial.map((h, indice) => (
              <li key={`${h.fecha}-${indice}`}><Fecha fecha={h.fecha} /> <span>{h.texto}</span></li>
            ))}
          </ol>
        ) : <p className="sub">No hay movimientos registrados.</p>}
      </Bloque>
    </Panel>
  );
}

function Bloque({ titulo, children }: { titulo: string; children: ReactNode }) {
  return <section className={css.bloque}><h3>{titulo}</h3>{children}</section>;
}

function CampoVentana({ ventanas, hoy, etiqueta }: { ventanas: VentanaFolio[]; hoy: string; etiqueta: string }) {
  return (
    <CampoEvento etiqueta={etiqueta}>
      {(id) => (
        <select id={id} name="ventanaId" defaultValue="" required>
          <option value="" disabled>Elige una ventana</option>
          {ventanas.map((v) => (
            <option key={v.id} value={v.id}>
              {fechaVisible(v.apertura)} – {fechaVisible(v.cierre)} · {ESTADO_VENTANA[estadoVentana(v, hoy)].texto}
            </option>
          ))}
        </select>
      )}
    </CampoEvento>
  );
}

function CampoArea({ opcional }: { opcional?: boolean }) {
  return (
    <CampoEvento etiqueta={opcional ? "Área a avisar (opcional)" : "Área responsable"}>
      {(id) => (
        <select id={id} name="areaId" required={!opcional} defaultValue="">
          <option value="" disabled={!opcional}>{opcional ? "No seleccionar" : "Elige un área"}</option>
          {AREAS.map((area) => <option key={area.id} value={area.id}>{area.nombre}</option>)}
        </select>
      )}
    </CampoEvento>
  );
}

function areaElegida(datos: FormData): AreaId {
  const area = AREAS.find((a) => a.id === valor(datos, "areaId"));
  if (!area) throw new Error("Elige un área válida.");
  return area.id;
}

function CampoMotivo({ etiqueta }: { etiqueta: string }) {
  return <CampoEvento etiqueta={etiqueta}>{(id) => <textarea id={id} name="motivo" rows={2} required />}</CampoEvento>;
}

function FormularioCompromiso({ caso, ventana, hoy, ocupado, enviar }: AccionProps & { ventana?: VentanaFolio; hoy: string }) {
  const [fecha, setFecha] = useState("");
  const [areaId, setAreaId] = useState<AreaId | "">("");
  return (
    <FormularioEvento
      etiqueta="Guardar compromiso por área" boton="Guardar compromiso" ocupado={ocupado} enviar={enviar}
      exito="Compromiso guardado."
      evento={(datos) => ({
        tipo: "compromiso", id: caso.id, areaId: areaElegida(datos),
        fecha: requerido(datos, "fecha", "Indica una fecha comprometida."),
      })}
    >
      <CampoEvento etiqueta="Área del compromiso">
        {(id) => (
          <select
            id={id} name="areaId" required value={areaId}
            onChange={(e) => {
              const elegido = AREAS_COMPROMISO.find((a) => a.id === e.target.value)?.id ?? "";
              setAreaId(elegido);
              setFecha(caso.compromisos.find((c) => c.areaId === elegido)?.fecha ?? "");
            }}
          >
            <option value="" disabled>Elige un área</option>
            {AREAS_COMPROMISO.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
          </select>
        )}
      </CampoEvento>
      <CampoEvento etiqueta="Fecha comprometida">
        {(id) => <input id={id} name="fecha" type="date" min={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} required />}
      </CampoEvento>
      {ventana && superaCierre(fecha, ventana) && (
        <p className={`${css.aviso} ${css.anchoCompleto}`} role="status">
          Esta fecha supera el cierre del folio ({fechaVisible(ventana.cierre)}). Puedes guardar el compromiso.
        </p>
      )}
    </FormularioEvento>
  );
}

function FormularioResultado({ caso, ocupado, enviar }: AccionProps) {
  const [resultado, setResultado] = useState<"" | "observado" | "acreditado">("");
  return (
    <FormularioEvento
      etiqueta="Guardar resultado de auditoría" boton="Guardar resultado" primario ocupado={ocupado} enviar={enviar}
      evento={(datos) => {
        if (resultado === "acreditado") return { tipo: "resolver", id: caso.id, resultado };
        if (resultado !== "observado") throw new Error("Elige un resultado.");
        return {
          tipo: "resolver", id: caso.id, resultado,
          motivo: requerido(datos, "motivo", "Detalla la observación del mandante."),
          areaId: AREAS.find((a) => a.id === valor(datos, "areaId"))?.id,
        };
      }}
    >
      <CampoEvento etiqueta="Resultado de auditoría">
        {(id) => (
          <select id={id} name="resultado" value={resultado} required onChange={(e) => setResultado(e.target.value as typeof resultado)}>
            <option value="" disabled>Elige un resultado</option>
            <option value="acreditado">Acreditado</option>
            <option value="observado">Observado</option>
          </select>
        )}
      </CampoEvento>
      {resultado === "observado" && <><CampoMotivo etiqueta="Motivo de la observación" /><CampoArea opcional /></>}
    </FormularioEvento>
  );
}
