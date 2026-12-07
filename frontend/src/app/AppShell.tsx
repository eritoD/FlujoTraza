/**
 * Armazón común (formato de propuesta-flujo-simple.html): franja superior con la marca y el selector
 * de vista en píldora; título de la vista; contenedor redondeado con cabecera (fecha de corte,
 * "Datos de ejemplo", avisos de Jefatura), secciones (las pestañas llegan con <Pestanas> por portal),
 * "Operando como" (roles con área) y el contenido.
 */
import { createContext, Suspense, useContext, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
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
  jefatura: "Seguimiento de la incorporación de técnicos",
  rrhh: "Personas y órdenes de ingreso",
  capacitacion: "Cursos de inducción",
  logistica: "Solicitudes de bodega",
  acreditacion: "Ingresos y ventanas de folio",
  ti: "Correo y alta en sistema",
  flota: "Coordinación de ingresos",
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

/** Dibuja las pestañas de una vista dentro de la fila de secciones del armazón. */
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
      <header className={css.opciones}>
        <div className={css.opcionesInterior}>
          <div className={css.marca}>
            <b>Ingresos de técnicos</b>
            <span>Elige la vista de tu área</span>
          </div>
          <div className={css.vista} role="group" aria-label="Vista">
            {VISTAS.map((v) => (
              <button key={v.rol} type="button" aria-pressed={rol === v.rol} onClick={() => cambiarVista(v.rol)}>
                {v.texto}
              </button>
            ))}
          </div>
          <SelectorTema className={css.tema} />
        </div>
      </header>

      <div className={css.intro}>
        <h1>{VISTAS.find((v) => v.rol === rol)?.texto}</h1>
        <p>{BAJADA[rol]}</p>
      </div>

      <div className={css.marco}>
        <header className={css.barra}>
          <strong className={css.producto}>Traza Ingresos</strong>
          <div className="meta">
            {ctx ? <span className={css.corte}>Corte: {fmtLargo(ctx.hoy)}</span> : null}
            {ctx?.datosDeEjemplo ? <span className="tag">Datos de ejemplo</span> : null}
            {rol === "jefatura" && ctx ? <IndicadorAvisos /> : null}
          </div>
        </header>

        <div className={css.secciones}>
          <div className={css.pestanas}>
            <div ref={setSlot} className={css.slot} />
            <nav className="tabs" aria-label="Coordinación de ingresos">
              {rol === "acreditacion" && <NavLink to="/acreditacion">Casos y calendario</NavLink>}
              <PreavisosLink rol={rol} actual={pathname === "/preavisos"} />
            </nav>
          </div>

          {personasArea.length ? (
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
          ) : null}
        </div>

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
