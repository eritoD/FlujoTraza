/**
 * Contenido del panel lateral con la ficha del técnico (openTech del prototipo).
 * Lo monta JefaturaLayout dentro de <Drawer> cuando existe ?tecnico=. El Drawer cierra con Escape y
 * con el fondo, y da el foco al botón "Cerrar" (data-foco-inicial).
 * Firma fija: export function FichaTecnico(p: { ingresoId: IngresoId; onCerrar: () => void })
 */
import type { ReactNode } from "react";
import { Boton } from "@/components/Boton";
import { EstadoCarga } from "@/components/EstadoCarga";
import { EstadoIngreso } from "@/components/EstadoIngreso";
import { MarcaTarea } from "@/components/MarcaTarea";
import { SemaforoIngreso } from "@/components/SemaforoIngreso";
import { AREA_POR_ID, TAREAS } from "@/domain/constantes";
import { diasHabiles, fmt, fmtRel, nombreDia } from "@/domain/fechas";
import type { Contexto, Ingreso, IngresoId } from "@/domain/types";
import { LogisticaDelTecnico } from "@/features/avisos/LogisticaDelTecnico";
import { useContexto, useIngreso, useIngresos } from "@/services/queries";
import { ChecklistAreas } from "./ChecklistAreas";
import css from "./ficha.module.css";
import { Recorrido } from "./Recorrido";

const MOTIVO_CANCELACION = "desiste antes de la firma de contrato";

function Encabezado({ titulo, bajada, onCerrar, children }: { titulo: ReactNode; bajada?: ReactNode; onCerrar: () => void; children?: ReactNode }) {
  return (
    <div className="dr-h">
      <div className="row">
        <div>
          <h3>{titulo}</h3>
          {bajada ? <div className="sub">{bajada}</div> : null}
        </div>
        <Boton pequeno onClick={onCerrar} data-foco-inicial>
          Cerrar
        </Boton>
      </div>
      {children}
    </div>
  );
}

function textoHoy(t: Ingreso): string {
  if (t.estado === "cancelado") return "—";
  if (t.estado === "operativo") return "Operativo " + fmt(t.resumen.fechaOperativo);
  return t.resumen.dia < 0 ? `Faltan ${-t.resumen.dia} d hábiles` : fmtRel(t.resumen.dia);
}

/** Primera letra en minúscula, para encadenar el motivo tras "Ingreso cancelado:". */
const minusculaInicial = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

function Ficha({ ingreso: t, contexto, onCerrar, extra }: { ingreso: Ingreso; contexto: Contexto; onCerrar: () => void; extra?: (t: Ingreso) => ReactNode }) {
  const persona = (id: string) => contexto.personas.find((p) => p.id === id)?.nombre ?? id;
  const proyecto = contexto.proyectos.find((p) => p.id === t.proyectoId)?.nombre ?? t.proyectoId;
  const grupo = contexto.grupos.find((g) => g.id === t.grupoId)?.nombre ?? t.grupoId;
  const pend = TAREAS.filter((d) => t.tareas[d.id].estado === "vencida" || t.tareas[d.id].estado === "porvencer");

  return (
    <>
      <Encabezado titulo={t.tecnico.nombre} bajada={`${t.tecnico.cargo} · ${proyecto}`} onCerrar={onCerrar}>
        <div className={css.chips}>
          <EstadoIngreso estado={t.estado} /> <SemaforoIngreso ingreso={t} />
        </div>
        <div className="dr-facts">
          <div>
            <span>Grupo</span>
            <b>{grupo}</b>
          </div>
          <div>
            <span>Día D</span>
            <b>
              {nombreDia(t.diaD)} {fmt(t.diaD)}
            </b>
          </div>
          <div>
            <span>Hoy</span>
            <b>{textoHoy(t)}</b>
          </div>
          <div>
            <span>Tareas</span>
            <b>
              {t.resumen.nCerradas} de {TAREAS.length} cerradas
            </b>
          </div>
        </div>
      </Encabezado>

      <div className="dr-b">
        {extra ? extra(t) : null}
        {t.estado === "cancelado" ? (
          <div className={`chip neutral ${css.cancelado}`}>
            Ingreso cancelado: {t.motivoCancelacion ? minusculaInicial(t.motivoCancelacion) : MOTIVO_CANCELACION}
          </div>
        ) : (
          <Recorrido ingreso={t} contexto={contexto} />
        )}

        {pend.length ? (
          <div>
            <h4>Para mover hoy</h4>
            <table>
              <tbody>
                {pend.map((d) => {
                  const k = t.tareas[d.id];
                  return (
                    <tr key={d.id}>
                      <td>
                        <MarcaTarea tarea={k} contexto={contexto} />
                      </td>
                      <td>
                        <div className="strong">{d.nombre}</div>
                        <div className="sub">
                          {AREA_POR_ID[d.areaId].nombre} · {persona(k.responsableId)}
                        </div>
                      </td>
                      <td className={`r ${k.estado === "vencida" ? "crit-t" : "warn-t"}`}>
                        {k.estado === "vencida" ? `${k.atraso} d de atraso` : `vence ${fmt(k.plazo)}`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}

        <ChecklistAreas ingreso={t} contexto={contexto} />

        <LogisticaDelTecnico ingreso={t} />

        <div className="sub">
          Pre-aviso recibido el {fmt(t.preAviso)} ({diasHabiles(t.preAviso, t.diaD, contexto.feriados)} días hábiles antes del Día D).
        </div>
      </div>
    </>
  );
}

export function FichaTecnico(p: { ingresoId: IngresoId; onCerrar: () => void; /** Bloque propio de cada vista (p. ej. datos de RRHH), arriba del recorrido. */ extra?: (t: Ingreso) => ReactNode }) {
  const uno = useIngreso(p.ingresoId);
  const lista = useIngresos();
  const contexto = useContexto();
  // Mientras llega getIngreso se usa el mismo ingreso de la lista ya cargada (sin parpadeo).
  const ingreso = uno.data ?? lista.data?.find((i) => i.id === p.ingresoId);

  if (ingreso && contexto.data) return <Ficha ingreso={ingreso} contexto={contexto.data} onCerrar={p.onCerrar} extra={p.extra} />;

  const error = contexto.error ?? (uno.error && !ingreso ? uno.error : null);
  return (
    <>
      <Encabezado titulo="Ficha del técnico" onCerrar={p.onCerrar} />
      <div className="dr-b">
        {error ? (
          <EstadoCarga
            error={error}
            onReintentar={() => {
              void uno.refetch();
              void contexto.refetch();
            }}
          />
        ) : (
          <EstadoCarga />
        )}
      </div>
    </>
  );
}
