/** Bloque de RRHH dentro del detalle lateral: etapa, datos de la ficha, pendientes y acceso a la ficha completa. */
import { Link } from "react-router-dom";
import { Chip } from "@/components/Chip";
import { ETAPAS_RRHH, META_ANTICIPACION_PREAVISO } from "@/domain/constantes";
import { fmt } from "@/domain/fechas";
import { anticipacionPreaviso, camposFaltantes, etapaRrhh } from "@/domain/rrhh";
import type { Contexto, Ingreso } from "@/domain/types";
import { rutaFicha } from "../comun/apoyo";
import { textoCampos } from "../logica";
import css from "./persona.module.css";

const VACIO = "Sin registrar";

export function DatosRrhhLateral({ ingreso: t, contexto: ctx }: { ingreso: Ingreso; contexto: Contexto }) {
  const etapa = ETAPAS_RRHH.find((e) => e.id === etapaRrhh(t));
  const faltan = camposFaltantes(t.tecnico);
  const antic = anticipacionPreaviso(t, ctx.feriados);
  const f = t.tecnico;
  const contrato = t.tareas.contrato;

  return (
    <section aria-label="Datos de RRHH">
      <h4>RRHH</h4>
      <div className={css.lateralChips}>
        <Chip nivel="neutral">{etapa?.nombre ?? "—"}</Chip>
        <Chip nivel={antic >= META_ANTICIPACION_PREAVISO ? "ok" : antic >= 2 ? "warn" : "crit"}>Pre-aviso {antic} d háb.</Chip>
        {contrato.cerradaEl ? null : (
          <Chip nivel={contrato.estado === "vencida" ? "crit" : "neutral"}>Contrato hasta {fmt(contrato.plazo)}</Chip>
        )}
        {faltan.length ? <Chip nivel="warn">Falta: {textoCampos(faltan)}</Chip> : null}
      </div>
      <dl className={css.lateralDatos}>
        <div><dt>RUT</dt><dd>{f.rut || VACIO}</dd></div>
        <div><dt>Teléfono</dt><dd>{f.telefono || VACIO}</dd></div>
        <div><dt>Correo</dt><dd>{f.email || VACIO}</dd></div>
        <div><dt>Contacto de emergencia</dt><dd>{f.contactoEmergencia ? `${f.contactoEmergencia.nombre} · ${f.contactoEmergencia.telefono}` : VACIO}</dd></div>
        <div><dt>Preocupacional</dt><dd>{f.preocupacional.resultado} · {fmt(f.preocupacional.fecha)}</dd></div>
        <div><dt>Tallas</dt><dd>Calzado {f.tallas.calzado ?? "por definir"} · Ropa {f.tallas.ropa ?? "por definir"}</dd></div>
      </dl>
      <Link className="btn" to={rutaFicha(t.id)}>
        Abrir ficha completa y editar
      </Link>
    </section>
  );
}
