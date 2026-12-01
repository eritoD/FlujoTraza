/**
 * Armazón común (DISENO-VISUAL.md §2): barra lateral con marca, selector de vista, secciones
 * (las pestañas de cada vista llegan con <Pestanas> por portal) y "Operando como" (Logística, RRHH y
 * Capacitación, con las personas del área de cada rol);
 * barra superior de contenido con fecha de corte, "Datos de ejemplo" e indicador de avisos
 * (Jefatura). Bajo 900 px la barra lateral pasa a barra superior pegajosa.
 */
import { createContext, Suspense, useContext, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { EstadoCarga } from "@/components/EstadoCarga";
import { AREA_DE_ROL } from "@/domain/constantes";
import { fmtLargo } from "@/domain/fechas";
import type { Rol } from "@/domain/types";
import { IndicadorAvisos } from "@/features/avisos/IndicadorAvisos";
import { useAcreditacion, useContexto } from "@/services/queries";
import css from "./AppShell.module.css";
import { portadaDe, rolDeRuta, useSesion } from "./SesionContext";
import { SelectorTema } from "./tema";

const BAJADA: Record<Rol, string> = {
  jefatura: "Jefatura de proyecto · Seguimiento de incorporación",
  rrhh: "RRHH · Personas y órdenes de ingreso",
  capacitacion: "Capacitación · Cursos de inducción",
  logistica: "Logística · Solicitudes de bodega",
  acreditacion: "Acreditación · Ingresos y ventanas de folio",
  ti: "TI · Correo y alta en sistema",
  flota: "Flota · Coordinación de ingresos",
};

/** Opciones del selector "Vista", en orden. */
const VISTAS: { rol: Rol; texto: string }[] = [
  { rol: "jefatura", texto: "Jefatura de proyecto" },
  { rol: "rrhh", texto: "RRHH" },
  { rol: "capacitacion", texto: "Capacitación" },
  { rol: "logistica", texto: "Logística / Bodega" },
  { rol: "acreditacion", texto: "Acreditación" },
  { rol: "ti", texto: "TI / Soporte" },
  { rol: "flota", texto: "Flota" },
];

const SlotPestanas = createContext<HTMLElement | null>(null);

/** Dibuja las pestañas de una vista dentro de la barra lateral (sección "Secciones"). */
export function Pestanas({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  const slot = useContext(SlotPestanas);
  if (!slot) return null;
  return createPortal(
    <nav className="tabs" aria-label={etiqueta}>
      {children}
    </nav>,
    slot,
  );
}

export function AppShell() {
  const { sesion, setRol, setPersona } = useSesion();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const contexto = useContexto();
  const [slot, setSlot] = useState<HTMLElement | null>(null);

  // El rol sigue a la ruta.
  const rolRuta = rolDeRuta(pathname);
  useEffect(() => {
    if (rolRuta) setRol(rolRuta);
  }, [rolRuta, setRol]);
  const rol = rolRuta ?? sesion.rol;

  const ctx = contexto.data;
  const areaRol = AREA_DE_ROL[rol];
  const personasArea = areaRol ? (ctx?.personas.filter((p) => p.areaId === areaRol && !p.generica) ?? []) : [];

  const cambiarVista = (r: Rol) => {
    if (r !== rol) navigate(portadaDe(r));
  };

  return (
    <div className={css.app}>
      <aside className={css.lateral} aria-label="Navegación principal">
        <div className={css.marca}>
          <b>Ingresos de técnicos</b>
          <span>{BAJADA[rol]}</span>
        </div>

        <section className={css.seccion}>
          <h2 className={css.seccionTitulo}>
            <IconoVista />
            Vista
          </h2>
          <div className={css.vista} role="group" aria-label="Vista">
            {VISTAS.map((v) => (
              <button key={v.rol} type="button" aria-pressed={rol === v.rol} onClick={() => cambiarVista(v.rol)}>
                {v.texto}
              </button>
            ))}
          </div>
        </section>

        <section className={css.seccion}>
          <h2 className={css.seccionTitulo}>
            <IconoSecciones />
            Secciones
          </h2>
          <div ref={setSlot} className={css.slot} />
          <nav className="tabs" aria-label="Coordinación de ingresos">
            {rol === "acreditacion" && <Link to="/acreditacion">Casos y calendario</Link>}
            <PreavisosLink rol={rol} actual={pathname === "/preavisos"} />
          </nav>
        </section>

        {personasArea.length ? (
          <section className={css.seccion}>
            <label className={css.operando}>
              Operando como
              <select value={sesion.personaId} onChange={(e) => setPersona(e.target.value)}>
                {!personasArea.some((p) => p.id === sesion.personaId) ? (
                  <option value={sesion.personaId} disabled>
                    Elige una persona
                  </option>
                ) : null}
                {personasArea.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre}
                  </option>
                ))}
              </select>
            </label>
          </section>
        ) : null}
      </aside>

      <div className={css.contenido}>
        <header className={css.barra}>
          <div className="meta">
            {ctx ? <span>Corte: {fmtLargo(ctx.hoy)}</span> : null}
            {ctx?.datosDeEjemplo ? <span className="tag">Datos de ejemplo</span> : null}
          </div>
          <div className="meta">
            {rol === "jefatura" && ctx ? <IndicadorAvisos /> : null}
            <SelectorTema />
          </div>
        </header>

        <SlotPestanas.Provider value={slot}>
          {contexto.isPending || contexto.isError ? (
            <main className="wrap">
              <EstadoCarga error={contexto.error} onReintentar={() => contexto.refetch()} />
            </main>
          ) : (
            <Suspense
              fallback={
                <main className="wrap">
                  <EstadoCarga />
                </main>
              }
            >
              <Outlet />
            </Suspense>
          )}
        </SlotPestanas.Provider>
      </div>
    </div>
  );
}

function PreavisosLink({ rol, actual }: { rol: Rol; actual: boolean }) {
  const { data } = useAcreditacion();
  const area = AREA_DE_ROL[rol] ?? "proyectos";
  const pendientes = new Set(data?.avisos.filter((a) => a.areaId === area &&
    data.casos.some((c) => c.id === a.casoId && !c.cancelado && c.estadoFolio !== "acreditado")).map((a) => a.casoId)).size;
  return <Link to="/preavisos" aria-current={actual ? "page" : undefined}>
    Preavisos y compromisos{pendientes > 0 ? ` (${pendientes})` : ""}
  </Link>;
}

/* Íconos decorativos de los encabezados de sección (trazo en currentColor). */
function IconoVista() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      <rect x="2" y="3" width="12" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M2 6.5h12" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function IconoSecciones() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      <path d="M3 13V8M8 13V3M13 13V6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
