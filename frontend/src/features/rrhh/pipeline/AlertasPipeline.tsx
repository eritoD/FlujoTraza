/** "Requiere atención": contratos por firmar, pre-avisos con poca anticipación y fichas incompletas. */
import { Link } from "react-router-dom";
import { fmt } from "@/domain/fechas";
import type { Contexto } from "@/domain/types";
import { Franja } from "../comun/Franja";
import { diasHab, nombreProyecto, rutaFicha } from "../comun/apoyo";
import { textoCampos, type AlertasRrhh } from "../logica";
import css from "./pipeline.module.css";

const MAX_VISIBLES = 5;

interface GrupoAlerta {
  id: string;
  titulo: string;
  ayuda: string;
  nivel: "crit" | "warn";
  items: { id: string; nombre: string; detalle: string }[];
}

export function AlertasPipeline({ alertas, contexto: ctx }: { alertas: AlertasRrhh; contexto: Contexto }) {
  if (!alertas.total) {
    return <Franja nivel="ok">Sin alertas: los contratos están al día, los pre-avisos cumplen la meta y las fichas están completas.</Franja>;
  }
  const grupos: GrupoAlerta[] = [
    {
      id: "contrato",
      titulo: "Contratos por firmar",
      ayuda: "Vencidos o que vencen hoy o mañana. TI no puede crear la cuenta sin contrato.",
      nivel: "crit",
      items: alertas.contrato.map((a) => ({
        id: a.ingreso.id,
        nombre: a.ingreso.tecnico.nombre,
        detalle: a.estado === "vencida" ? `Vencido hace ${diasHab(a.atraso)}` : `Vence el ${fmt(a.ingreso.tareas.contrato.plazo)}`,
      })),
    },
    {
      id: "anticipacion",
      titulo: "Pre-aviso con poca anticipación",
      ayuda: "Menos de 3 días hábiles entre el pre-aviso y el Día D: las áreas quedan con poco margen.",
      nivel: "warn",
      items: alertas.anticipacion.map((a) => ({
        id: a.ingreso.id,
        nombre: a.ingreso.tecnico.nombre,
        detalle: `${diasHab(a.dias)} · Día D ${fmt(a.ingreso.diaD)} · ${nombreProyecto(ctx, a.ingreso.proyectoId)}`,
      })),
    },
    {
      id: "faltantes",
      titulo: "Fichas incompletas",
      ayuda: "Logística usa las tallas para el EPP y TI el correo y teléfono.",
      nivel: "warn",
      items: alertas.faltantes.map((a) => ({
        id: a.ingreso.id,
        nombre: a.ingreso.tecnico.nombre,
        detalle: `Falta ${textoCampos(a.campos)}`,
      })),
    },
  ];
  return (
    <section className={`panel ${css.alertas}`} aria-labelledby="alertas-titulo">
      <div className="panel-h">
        <div>
          <h2 id="alertas-titulo">Requiere atención</h2>
          <p>
            {alertas.total} {alertas.total === 1 ? "alerta" : "alertas"} con los filtros actuales. Abre la ficha para resolverlas.
          </p>
        </div>
      </div>
      <div className={css.alertasGrid}>
        {grupos.map((g) => (
          <div key={g.id} className={css.alertaGrupo} data-nivel={g.items.length ? g.nivel : "ok"}>
            <h3>
              {g.titulo} <span className={css.contador}>{g.items.length}</span>
            </h3>
            <p className="sub">{g.ayuda}</p>
            {g.items.length ? (
              <ul>
                {g.items.slice(0, MAX_VISIBLES).map((it) => (
                  <li key={it.id}>
                    <Link to={rutaFicha(it.id)}>{it.nombre}</Link>
                    <span className="sub">{it.detalle}</span>
                  </li>
                ))}
                {g.items.length > MAX_VISIBLES ? <li className="sub">y {g.items.length - MAX_VISIBLES} más</li> : null}
              </ul>
            ) : (
              <p className={css.sinAlertas}>Nada pendiente.</p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
