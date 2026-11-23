/**
 * El único botón grande del detalle, según la etapa (tabla de §5.3), con una frase que explica
 * qué falta cuando no se puede avanzar. Acciones secundarias como enlaces.
 */
import { Boton } from "@/components/Boton";
import { ETIQUETA_ACCION } from "@/domain/constantes";
import { fmt } from "@/domain/fechas";
import { itemsPorReservar, lineasEntregables } from "@/domain/solicitudes";
import type { Contexto, LineaId, PersonaId, SolicitudDetalle } from "@/domain/types";
import { lineasActivas, nombrePersona, plural, textoEspera, verboEntrega } from "./apoyo";
import css from "./solicitud.module.css";

export interface AccionesHandlers {
  onTomar: () => void;
  onIniciar: () => void;
  onMarcarLista: () => void;
  onEntregar: (lineaIds: LineaId[]) => void;
  onLiberar: () => void;
  onVolver: () => void;
}

interface Props extends AccionesHandlers {
  d: SolicitudDetalle;
  contexto: Contexto | undefined;
  personaId: PersonaId;
  modo: "gestion" | "lectura";
  ocupado: boolean;
}

interface Plan {
  boton?: { texto: string; habilitado: boolean; accion: () => void };
  /** Qué significa o qué falta. */
  frase: string;
  /** Acción intermedia (botón normal), p. ej. entregar a quienes ya tienen todo. */
  extra?: { texto: string; accion: () => void };
}

function n(k: number, s: string, p: string) {
  return `${k} ${plural(k, s, p)}`;
}

/** Explica qué falta para poder marcar la solicitud lista. */
function queFalta(d: SolicitudDetalle, indicar = true): string {
  const pend = itemsPorReservar(d);
  const sinReservar = pend.filter((i) => i.estado === "pendiente").length;
  const faltantes = pend.filter((i) => i.estado === "faltante").length;
  const partes: string[] = [];
  if (sinReservar) partes.push(`${n(sinReservar, "ítem", "ítems")} por reservar`);
  if (faltantes) partes.push(`${n(faltantes, "ítem", "ítems")} con falta de stock`);
  if (!partes.length) return "Todo está reservado.";
  const base = `Faltan ${partes.join(" y ")}.`;
  return indicar ? `${base} Resérvelos en “Qué preparar” para poder marcarla lista.` : base;
}

/** Frase de espera de las líneas bloqueadas (agrupada). */
function fraseBloqueo(d: SolicitudDetalle): string {
  const bloqueadas = lineasActivas(d).filter((l) => l.estado !== "entregada" && l.bloqueadaPor.length);
  if (!bloqueadas.length) return "";
  const deps = [...new Set(bloqueadas.flatMap((l) => l.bloqueadaPor))];
  return `${n(bloqueadas.length, "técnico", "técnicos")} todavía no ${bloqueadas.length === 1 ? "puede" : "pueden"} recibir: ${textoEspera(deps)}.`;
}

function planGestion(d: SolicitudDetalle, h: AccionesHandlers): Plan {
  const acc = new Set(d.accionesDisponibles);
  const entregables = lineasEntregables(d);
  const verbo = verboEntrega(d);
  const textoEntregar = (k: number) =>
    d.tipo === "suite" ? `${verbo} (${k})` : k === 1 ? `${verbo} a 1 técnico` : `${verbo} a ${k} técnicos`;
  const bloqueo = fraseBloqueo(d);

  switch (d.estado) {
    case "nueva":
      return acc.has("tomar")
        ? {
            boton: { texto: ETIQUETA_ACCION.tomar, habilitado: true, accion: h.onTomar },
            frase: "Al tomarla queda a su nombre y la jefatura ve que bodega la está atendiendo.",
          }
        : { frase: "Esta solicitud no se puede tomar ahora." };
    case "tomada":
      return {
        boton: { texto: ETIQUETA_ACCION.iniciar_preparacion, habilitado: acc.has("iniciar_preparacion"), accion: h.onIniciar },
        frase: "Después reserve cada ítem en “Qué preparar”. También puede empezar reservando directamente.",
      };
    case "en_preparacion": {
      const listo = acc.has("marcar_lista");
      const plan: Plan = {
        boton: { texto: ETIQUETA_ACCION.marcar_lista, habilitado: listo, accion: h.onMarcarLista },
        frase: listo ? "Todo está reservado. Márquela lista y luego entregue a cada técnico." : queFalta(d),
      };
      if (acc.has("entregar") && entregables.length) {
        plan.extra = { texto: `${textoEntregar(entregables.length)} que ya ${entregables.length === 1 ? "tiene" : "tienen"} todo`, accion: () => h.onEntregar(entregables.map((l) => l.id)) };
      }
      if (bloqueo) plan.frase += ` ${bloqueo}`;
      return plan;
    }
    case "lista": {
      if (acc.has("entregar") && entregables.length) {
        return {
          boton: { texto: textoEntregar(entregables.length), habilitado: true, accion: () => h.onEntregar(entregables.map((l) => l.id)) },
          frase:
            (d.tipo === "suite"
              ? "Confirma que las cuentas Suite quedaron creadas. "
              : "Entregue cuando el técnico retire sus cosas. También puede entregar a cada uno en “Por técnico”. ") +
            (bloqueo ? `${bloqueo} Se ${d.tipo === "suite" ? "crean" : "entregan"} después.` : ""),
        };
      }
      return {
        boton: { texto: verbo, habilitado: false, accion: () => undefined },
        frase: bloqueo
          ? `Todo está preparado, pero todavía no se puede ${d.tipo === "suite" ? "crear las cuentas" : "entregar"}. ${bloqueo}`
          : "No hay técnicos listos para entregar.",
      };
    }
    case "entregada":
      return { frase: `Solicitud entregada completa el ${fmt(d.cerradaEl)}. No queda nada por hacer.` };
    case "anulada":
      return { frase: "Solicitud anulada: no requiere acciones." };
  }
}

/** Qué está pasando, en palabras, para la jefatura (modo lectura). */
function fraseLectura(d: SolicitudDetalle, contexto: Contexto | undefined): string {
  const quien = d.responsableId ? nombrePersona(contexto, d.responsableId) : "";
  const bloqueo = fraseBloqueo(d);
  switch (d.estado) {
    case "nueva":
      return `Bodega aún no toma esta solicitud.${bloqueo ? ` ${bloqueo}` : ""}`;
    case "tomada":
      return `${quien} tomó la solicitud y aún no empieza a prepararla.`;
    case "en_preparacion":
      return `${quien} está preparando la solicitud. ${queFalta(d, false)}${bloqueo ? ` ${bloqueo}` : ""}`;
    case "lista":
      return `Todo está preparado.${bloqueo ? ` ${bloqueo}` : " Falta que los técnicos retiren."}`;
    case "entregada":
      return `Entregada completa el ${fmt(d.cerradaEl)}.`;
    case "anulada":
      return "Solicitud anulada: todos sus técnicos cancelaron el ingreso.";
  }
}

export function AccionPrincipal(p: Props) {
  const { d, contexto, personaId, modo, ocupado } = p;

  if (modo === "lectura") {
    return (
      <div className={`panel ${css.accion}`}>
        <div className={css.accionTexto}>
          <h2>Qué está pasando</h2>
          <p>{fraseLectura(d, contexto)}</p>
        </div>
      </div>
    );
  }

  const plan = planGestion(d, p);
  const acc = new Set(d.accionesDisponibles);
  const deOtro = d.responsableId && d.responsableId !== personaId;

  return (
    <div className={`panel ${css.accion}`}>
      <div className={css.accionTexto}>
        <h2>Siguiente paso</h2>
        <p id="accion-frase">{plan.frase}</p>
        {deOtro ? (
          <p className={css.nota}>
            La tiene {nombrePersona(contexto, d.responsableId)}. Si continúa, sus acciones quedan registradas a nombre de{" "}
            {nombrePersona(contexto, personaId)}.
          </p>
        ) : null}
      </div>
      <div className={css.accionBotones}>
        {plan.boton ? (
          <Boton
            variante="primario"
            className={css.botonGrande}
            disabled={!plan.boton.habilitado || ocupado}
            aria-describedby="accion-frase"
            onClick={plan.boton.accion}
          >
            {ocupado ? "Guardando…" : plan.boton.texto}
          </Boton>
        ) : null}
        {plan.extra ? (
          <Boton disabled={ocupado} onClick={plan.extra.accion}>
            {plan.extra.texto}
          </Boton>
        ) : null}
        {acc.has("liberar") || acc.has("volver_a_preparacion") ? (
          <div className={css.secundarias}>
            {acc.has("volver_a_preparacion") ? (
              <Boton variante="link" disabled={ocupado} onClick={p.onVolver}>
                Volver a preparación
              </Boton>
            ) : null}
            {acc.has("liberar") ? (
              <Boton variante="link" disabled={ocupado} onClick={p.onLiberar} title="Deja la solicitud sin responsable y libera las reservas">
                Liberar (devolver a la bandeja)
              </Boton>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
