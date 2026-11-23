/**
 * /rrhh/personas/:ingresoId — Ficha de la persona (paquete R).
 * Encabezado con etapa y hechos clave, firma de contrato (tarea de RRHH), datos editables de la ficha,
 * checklist de las 15 tareas en solo lectura, Logística del técnico y cancelación con motivo.
 */
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Boton } from "@/components/Boton";
import { Chip } from "@/components/Chip";
import { EstadoCarga } from "@/components/EstadoCarga";
import { EstadoIngreso } from "@/components/EstadoIngreso";
import { SemaforoIngreso } from "@/components/SemaforoIngreso";
import { Vacio } from "@/components/Vacio";
import { ETIQUETA_ETAPA_RRHH, META_ANTICIPACION_PREAVISO, TAREAS } from "@/domain/constantes";
import { diasHabiles, fmt, fmtCorto } from "@/domain/fechas";
import { anticipacionPreaviso, camposFaltantes, etapaRrhh, normalizarRut } from "@/domain/rrhh";
import type { CampoFicha, Contexto, Ingreso } from "@/domain/types";
import { LogisticaDelTecnico } from "@/features/avisos/LogisticaDelTecnico";
import { useContexto, useIngreso, useIngresos } from "@/services/queries";
import { diasHab, nombreGrupo, nombreProyecto } from "./comun/apoyo";
import { Franja } from "./comun/Franja";
import comun from "./comun/comun.module.css";
import { textoCampos } from "./logica";
import { ChecklistPersona } from "./persona/ChecklistPersona";
import { DialogoCancelar } from "./persona/DialogoCancelar";
import { FirmaContrato } from "./persona/FirmaContrato";
import { FormFicha } from "./persona/FormFicha";
import css from "./persona/persona.module.css";

/** Primer control de la ficha para cada dato faltante. */
const ID_CAMPO: Record<CampoFicha, string> = {
  rut: "fi-rut",
  telefono: "fi-telefono",
  email: "fi-email",
  contactoEmergencia: "fi-contactoNombre",
  calzado: "fi-calzado",
  ropa: "fi-ropa",
};

export default function PersonaPage() {
  const { ingresoId = "" } = useParams();
  const uno = useIngreso(ingresoId);
  const lista = useIngresos();
  const contexto = useContexto();
  const ingreso = uno.data ?? lista.data?.find((i) => i.id === ingresoId);

  if (ingreso && contexto.data && lista.data) return <Ficha ingreso={ingreso} contexto={contexto.data} todos={lista.data} />;

  const noExiste = uno.isError && !ingreso && (uno.error as { codigo?: string })?.codigo === "no_encontrado";
  if (noExiste) {
    return (
      <section className={`view ${comun.vista}`}>
        <Link to="/rrhh/pipeline" className={comun.volver}>
          ← Órdenes de ingreso
        </Link>
        <Vacio>No existe la orden de ingreso {ingresoId}.</Vacio>
      </section>
    );
  }
  return (
    <EstadoCarga
      error={contexto.error ?? lista.error ?? (!ingreso ? uno.error : null)}
      onReintentar={() => {
        void uno.refetch();
        void lista.refetch();
        void contexto.refetch();
      }}
    />
  );
}

function Ficha({ ingreso: t, contexto: ctx, todos }: { ingreso: Ingreso; contexto: Contexto; todos: Ingreso[] }) {
  const [cancelando, setCancelando] = useState(false);
  const etapa = etapaRrhh(t);
  const faltan = camposFaltantes(t.tecnico);
  const antic = anticipacionPreaviso(t, ctx.feriados);
  const dia = diasHabiles(ctx.hoy, t.diaD, ctx.feriados);
  const rutsVigentes = useMemo(() => {
    const m = new Map<string, string>();
    for (const i of todos) {
      const r = i.tecnico.rut ? normalizarRut(i.tecnico.rut) : null;
      if (!i.cancelado && r) m.set(r, i.id);
    }
    return m;
  }, [todos]);
  const sePuedeCancelar = !t.cancelado && t.estado !== "operativo";

  return (
    <section className={`view ${comun.vista}`}>
      <div className={comun.cabecera}>
        <div>
          <Link to="/rrhh/pipeline" className={comun.volver}>
            ← Órdenes de ingreso
          </Link>
          <h1>{t.tecnico.nombre}</h1>
          <p>
            {t.tecnico.cargo} · {nombreProyecto(ctx, t.proyectoId)} · RUT <span className="num">{t.tecnico.rut || "sin registrar"}</span>
          </p>
          <div className={css.estados}>
            <span className={css.etapa} data-etapa={etapa}>
              Etapa RRHH: <b>{ETIQUETA_ETAPA_RRHH[etapa]}</b>
            </span>
            <EstadoIngreso estado={t.estado} />
            <SemaforoIngreso ingreso={t} />
          </div>
        </div>
        {sePuedeCancelar ? (
          <div className={comun.cabeceraAcciones}>
            <Boton onClick={() => setCancelando(true)} className={css.botonCancelar}>
              Cancelar ingreso
            </Boton>
          </div>
        ) : null}
      </div>

      <dl className={css.hechos}>
        <div>
          <dt>Grupo</dt>
          <dd>{nombreGrupo(ctx, t.grupoId)}</dd>
        </div>
        <div>
          <dt>Día D</dt>
          <dd>
            {fmtCorto(t.diaD)}{" "}
            <span className="sub">{t.cancelado ? "" : dia > 0 ? `en ${diasHab(dia)}` : dia === 0 ? "hoy" : `hace ${diasHab(-dia)}`}</span>
          </dd>
        </div>
        <div>
          <dt>Pre-aviso</dt>
          <dd>
            {fmt(t.preAviso)}{" "}
            <Chip nivel={antic >= META_ANTICIPACION_PREAVISO ? "ok" : antic >= 2 ? "warn" : "crit"} title="Días hábiles entre el pre-aviso y el Día D (meta: 3 o más)">
              {diasHab(antic)}
            </Chip>
          </dd>
        </div>
        <div>
          <dt>Tareas</dt>
          <dd>
            {t.resumen.nCerradas} de {TAREAS.length} cerradas
            {t.resumen.nVencidas ? <span className="crit-t"> · {t.resumen.nVencidas} vencidas</span> : null}
          </dd>
        </div>
      </dl>

      {t.cancelado ? (
        <Franja nivel="info">
          <b>Ingreso cancelado.</b> {t.motivoCancelacion ? `Motivo: ${t.motivoCancelacion}.` : ""} Sus tareas y entregas quedaron anuladas.
        </Franja>
      ) : faltan.length ? (
        <Franja nivel="warn">
          <b>Ficha incompleta:</b> falta {textoCampos(faltan)}.{" "}
          {faltan.some((c) => c === "calzado" || c === "ropa")
            ? "Sin tallas, Logística no puede reservar el EPP."
            : "Las áreas necesitan estos datos antes del Día D."}{" "}
          <button type="button" className="btn link" onClick={() => document.getElementById(ID_CAMPO[faltan[0]])?.focus()}>
            Completar ahora
          </button>
        </Franja>
      ) : null}

      <div className={css.layout}>
        <div className={css.colPrincipal}>
          <FirmaContrato ingreso={t} contexto={ctx} />
          <FormFicha key={t.id} ingreso={t} contexto={ctx} rutsVigentes={rutsVigentes} />
        </div>
        <div className={css.colLateral}>
          <ChecklistPersona ingreso={t} contexto={ctx} />
          <div className={`panel ${css.logistica}`}>
            <div className="panel-b">
              <LogisticaDelTecnico ingreso={t} />
            </div>
          </div>
        </div>
      </div>

      {sePuedeCancelar ? <DialogoCancelar ingreso={t} abierto={cancelando} onCerrar={() => setCancelando(false)} /> : null}
    </section>
  );
}
