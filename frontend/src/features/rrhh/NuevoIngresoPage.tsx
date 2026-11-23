/**
 * /rrhh/nuevo — Nueva orden de ingreso (paquete R).
 * RRHH registra la ficha y "levanta la orden": al guardar se generan las 15 tareas con plazos desde el
 * Día D y sale el pre-aviso a todas las áreas. Validación en línea con las mismas reglas que el servidor
 * (validarNuevoIngreso); vista previa de anticipación, grupo y plazos por área.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Boton } from "@/components/Boton";
import { EstadoCarga, mensajeDeError } from "@/components/EstadoCarga";
import { useToast } from "@/components/Toast";
import { CARGOS_VALIDOS, TALLAS_CALZADO_FICHA, TALLAS_ROPA_FICHA } from "@/domain/constantes";
import { fmtCorto, fmtLargo } from "@/domain/fechas";
import { normalizarRut, validarNuevoIngreso, type ErroresCampos } from "@/domain/rrhh";
import type { Cargo, Contexto, Ingreso, TallaRopa } from "@/domain/types";
import { ApiError } from "@/services/api";
import { useContexto, useCrearIngreso, useIngresos } from "@/services/queries";
import { CampoForm } from "./comun/CampoForm";
import { Franja } from "./comun/Franja";
import { rutaFicha } from "./comun/apoyo";
import comun from "./comun/comun.module.css";
import { aNuevoIngreso, diaDSugerido, formularioOrdenVacio, type FormularioOrden } from "./logica";
import css from "./nuevo/nuevo.module.css";
import { VistaPrevia } from "./nuevo/VistaPrevia";

type Clave = keyof FormularioOrden;

/** Campo del formulario → clave de error del validador (contacto y preocupacional comparten clave). */
const CLAVE_ERROR: Partial<Record<Clave, string>> = {
  contactoNombre: "contactoEmergencia",
  contactoTelefono: "contactoEmergencia",
  preocupacionalResultado: "preocupacional",
};
const claveError = (k: Clave) => CLAVE_ERROR[k] ?? k;

export default function NuevoIngresoPage() {
  const contexto = useContexto();
  const ingresos = useIngresos();
  if (!contexto.data || !ingresos.data) {
    return (
      <EstadoCarga
        error={contexto.error ?? ingresos.error}
        onReintentar={() => {
          void contexto.refetch();
          void ingresos.refetch();
        }}
      />
    );
  }
  return <Formulario contexto={contexto.data} ingresos={ingresos.data} />;
}

function Formulario({ contexto: ctx, ingresos }: { contexto: Contexto; ingresos: Ingreso[] }) {
  const navigate = useNavigate();
  const toast = useToast();
  const crear = useCrearIngreso();
  const [f, setF] = useState<FormularioOrden>(() => formularioOrdenVacio(ctx.hoy));
  const [tocados, setTocados] = useState<Partial<Record<string, boolean>>>({});
  const [intentado, setIntentado] = useState(false);
  const [errServidor, setErrServidor] = useState<ErroresCampos>({});
  const [errGeneral, setErrGeneral] = useState<string | null>(null);
  const [enfocar, setEnfocar] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  const rutsVigentes = useMemo(() => {
    const m = new Map<string, string>();
    for (const i of ingresos) {
      const r = i.tecnico.rut ? normalizarRut(i.tecnico.rut) : null;
      if (!i.cancelado && r) m.set(r, i.id);
    }
    return m;
  }, [ingresos]);

  const input = aNuevoIngreso(f);
  const errLocal = validarNuevoIngreso(input, { hoy: ctx.hoy, feriados: ctx.feriados, proyectos: ctx.proyectos, rutsVigentes });
  const errores: ErroresCampos = { ...errLocal, ...errServidor };
  const visible = (clave: string) => (intentado || tocados[clave] ? errores[clave] : undefined);
  const nErrores = Object.keys(errores).filter((k) => errores[k]).length;

  // Tras un intento fallido, el foco va al primer campo marcado (orden del formulario).
  useEffect(() => {
    if (!enfocar) return;
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [enfocar]);

  const cambiar = <K extends Clave>(k: K, v: FormularioOrden[K]) => {
    setF((prev) => ({ ...prev, [k]: v }));
    const ce = claveError(k);
    if (errServidor[ce]) setErrServidor(({ [ce]: _, ...resto }) => resto);
  };
  const tocar = (k: Clave) => setTocados((t) => ({ ...t, [claveError(k)]: true }));

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    setErrGeneral(null);
    if (Object.keys(errLocal).length) {
      setEnfocar((n) => n + 1);
      return;
    }
    try {
      const nuevo = await crear.mutateAsync(input);
      toast(`Orden levantada para ${nuevo.tecnico.nombre}: el pre-aviso llegó a todas las áreas.`);
      navigate(rutaFicha(nuevo.id));
    } catch (err) {
      const campos = err instanceof ApiError && err.codigo === "validacion" ? (err.detalle?.campos as ErroresCampos | undefined) : undefined;
      if (campos && Object.keys(campos).length) {
        setErrServidor(campos);
        setEnfocar((n) => n + 1);
      } else {
        setErrGeneral(mensajeDeError(err));
      }
    }
  };

  const sugerido = diaDSugerido(f.preAviso || ctx.hoy, ctx.feriados);
  const guardando = crear.isPending;

  /** Props comunes de un control de texto. */
  const texto = (k: Clave) => ({
    value: f[k] as string,
    onChange: (e: { target: { value: string } }) => cambiar(k, e.target.value as never),
    onBlur: () => tocar(k),
    disabled: guardando,
  });

  return (
    <section className={`view ${comun.vista}`}>
      <div className={comun.cabecera}>
        <div>
          <Link to="/rrhh/pipeline" className={comun.volver}>
            ← Órdenes de ingreso
          </Link>
          <h1>Nueva orden de ingreso</h1>
          <p>
            Al levantar la orden se generan las 15 tareas con plazo desde el Día D y sale el <b>pre-aviso</b> a Proyectos,
            Capacitación, Logística, TI, Flota y Acreditación. Corte: {fmtLargo(ctx.hoy)}.
          </p>
        </div>
      </div>

      <form ref={formRef} className={css.formulario} onSubmit={enviar} noValidate aria-describedby="no-obligatorios">
        <div className={css.secciones}>
          <p id="no-obligatorios" className="sub">
            Los campos con <span className={comun.obligatorio}>*</span> son obligatorios. Lo demás puede quedar pendiente y
            completarse en la ficha, pero las áreas lo necesitan antes del Día D.
          </p>

          {intentado && nErrores ? (
            <Franja nivel="crit" role="alert">
              <b>
                {nErrores === 1 ? "Hay 1 campo por corregir." : `Hay ${nErrores} campos por corregir.`}
              </b>{" "}
              Están marcados en rojo.
            </Franja>
          ) : null}
          {errGeneral ? (
            <Franja nivel="crit" role="alert" acciones={<Boton variante="link" onClick={() => setErrGeneral(null)}>Cerrar</Boton>}>
              No se pudo levantar la orden. {errGeneral}
            </Franja>
          ) : null}

          <fieldset className={`panel ${css.seccion}`}>
            <legend>Persona</legend>
            <div className={css.grilla}>
              <CampoForm id="no-nombre" etiqueta="Nombre completo" obligatorio error={visible("nombre")} className={css.ancho2}>
                {(a) => <input {...a} {...texto("nombre")} autoComplete="off" />}
              </CampoForm>
              <CampoForm id="no-rut" etiqueta="RUT" obligatorio error={visible("rut")} ayuda="Con dígito verificador, p. ej. 12.345.678-5.">
                {(a) => (
                  <input
                    {...a}
                    {...texto("rut")}
                    inputMode="text"
                    autoComplete="off"
                    onBlur={() => {
                      tocar("rut");
                      const n = normalizarRut(f.rut);
                      if (n && n !== f.rut) cambiar("rut", n);
                    }}
                  />
                )}
              </CampoForm>
              <CampoForm id="no-cargo" etiqueta="Cargo" obligatorio error={visible("cargo")}>
                {(a) => (
                  <select {...a} value={f.cargo} onChange={(e) => cambiar("cargo", e.target.value as Cargo)} onBlur={() => tocar("cargo")} disabled={guardando}>
                    <option value="">Elige un cargo</option>
                    {CARGOS_VALIDOS.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                )}
              </CampoForm>
              <CampoForm id="no-fechaNacimiento" etiqueta="Fecha de nacimiento" opcional error={visible("fechaNacimiento")}>
                {(a) => <input {...a} type="date" {...texto("fechaNacimiento")} max={ctx.hoy} />}
              </CampoForm>
              <CampoForm id="no-licencia" etiqueta="Licencia de conducir">
                {(a) => (
                  <label className={css.check}>
                    <input
                      id={a.id}
                      type="checkbox"
                      checked={f.licenciaClaseB}
                      onChange={(e) => cambiar("licenciaClaseB", e.target.checked)}
                      disabled={guardando}
                    />
                    Tiene licencia clase B
                  </label>
                )}
              </CampoForm>
            </div>
          </fieldset>

          <fieldset className={`panel ${css.seccion}`}>
            <legend>Orden de ingreso</legend>
            <div className={css.grilla}>
              <CampoForm id="no-proyectoId" etiqueta="Proyecto" obligatorio error={visible("proyectoId")} className={css.ancho2}>
                {(a) => (
                  <select {...a} value={f.proyectoId} onChange={(e) => cambiar("proyectoId", e.target.value)} onBlur={() => tocar("proyectoId")} disabled={guardando}>
                    <option value="">Elige un proyecto</option>
                    {ctx.proyectos.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre}
                      </option>
                    ))}
                  </select>
                )}
              </CampoForm>
              <CampoForm
                id="no-diaD"
                etiqueta="Día D (ingreso)"
                obligatorio
                error={visible("diaD")}
                ayuda={
                  <>
                    Día hábil. Para cumplir la meta de 3 días hábiles de aviso: {fmtCorto(sugerido)} o después.{" "}
                    {f.diaD !== sugerido ? (
                      <button type="button" className="btn link" onClick={() => { cambiar("diaD", sugerido); tocar("diaD"); }} disabled={guardando}>
                        Usar {fmtCorto(sugerido)}
                      </button>
                    ) : null}
                  </>
                }
              >
                {(a) => <input {...a} type="date" {...texto("diaD")} min={ctx.hoy} />}
              </CampoForm>
              <CampoForm
                id="no-preAviso"
                etiqueta="Fecha del pre-aviso"
                obligatorio
                error={visible("preAviso")}
                ayuda="Día en que se aprobó el preocupacional y se avisa a las áreas. Por defecto, hoy."
              >
                {(a) => <input {...a} type="date" {...texto("preAviso")} max={ctx.hoy} />}
              </CampoForm>
              <CampoForm
                id="no-preocupacionalResultado"
                etiqueta="Examen preocupacional"
                error={visible("preocupacional")}
                ayuda={
                  f.preocupacionalResultado === "pendiente"
                    ? "La orden queda en etapa Preocupacional hasta registrar el resultado en la ficha."
                    : "Aprobado en la fecha del pre-aviso."
                }
              >
                {(a) => (
                  <select
                    {...a}
                    value={f.preocupacionalResultado}
                    onChange={(e) => cambiar("preocupacionalResultado", e.target.value as FormularioOrden["preocupacionalResultado"])}
                    disabled={guardando}
                  >
                    <option value="aprobado">Aprobado</option>
                    <option value="pendiente">Pendiente de resultado</option>
                  </select>
                )}
              </CampoForm>
            </div>
          </fieldset>

          <fieldset className={`panel ${css.seccion}`}>
            <legend>Contacto</legend>
            <div className={css.grilla}>
              <CampoForm id="no-telefono" etiqueta="Teléfono" error={visible("telefono")} ayuda="Lo usa TI para el celular corporativo.">
                {(a) => <input {...a} type="tel" {...texto("telefono")} placeholder="+56 9 1234 5678" autoComplete="off" />}
              </CampoForm>
              <CampoForm id="no-email" etiqueta="Correo personal" error={visible("email")}>
                {(a) => <input {...a} type="email" {...texto("email")} placeholder="nombre@correo.cl" autoComplete="off" />}
              </CampoForm>
              <CampoForm id="no-direccion" etiqueta="Dirección" opcional>
                {(a) => <input {...a} {...texto("direccion")} autoComplete="off" />}
              </CampoForm>
              <CampoForm id="no-comuna" etiqueta="Comuna" opcional>
                {(a) => <input {...a} {...texto("comuna")} autoComplete="off" />}
              </CampoForm>
              <CampoForm id="no-contactoNombre" etiqueta="Contacto de emergencia: nombre" error={visible("contactoEmergencia")}>
                {(a) => <input {...a} {...texto("contactoNombre")} autoComplete="off" />}
              </CampoForm>
              <CampoForm id="no-contactoTelefono" etiqueta="Contacto de emergencia: teléfono">
                {(a) => (
                  <input
                    {...a}
                    aria-invalid={visible("contactoEmergencia") ? true : undefined}
                    aria-describedby={visible("contactoEmergencia") ? "no-contactoNombre-error" : undefined}
                    type="tel"
                    {...texto("contactoTelefono")}
                    placeholder="+56 9 1234 5678"
                    autoComplete="off"
                  />
                )}
              </CampoForm>
            </div>
          </fieldset>

          <fieldset className={`panel ${css.seccion}`}>
            <legend>Tallas para EPP</legend>
            <p className={`sub ${css.leyenda}`}>
              Logística prepara el EPP con estas tallas. Si quedan vacías, los ítems quedan “por definir” y bodega no puede reservarlos.
            </p>
            <div className={css.grilla}>
              <CampoForm id="no-calzado" etiqueta="Calzado" error={visible("calzado")}>
                {(a) => (
                  <select {...a} value={f.calzado} onChange={(e) => cambiar("calzado", e.target.value)} disabled={guardando}>
                    <option value="">Sin registrar</option>
                    {TALLAS_CALZADO_FICHA.map((t) => (
                      <option key={t} value={String(t)}>
                        {t}
                      </option>
                    ))}
                  </select>
                )}
              </CampoForm>
              <CampoForm id="no-ropa" etiqueta="Ropa" error={visible("ropa")}>
                {(a) => (
                  <select {...a} value={f.ropa} onChange={(e) => cambiar("ropa", e.target.value as TallaRopa | "")} disabled={guardando}>
                    <option value="">Sin registrar</option>
                    {TALLAS_ROPA_FICHA.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                )}
              </CampoForm>
            </div>
          </fieldset>
        </div>

        <VistaPrevia formulario={f} contexto={ctx} ingresos={ingresos} className={css.previa} />

        <div className={css.acciones}>
          <Boton type="submit" variante="primario" disabled={guardando}>
            {guardando ? "Levantando orden…" : "Levantar orden y enviar pre-aviso"}
          </Boton>
          <Link to="/rrhh/pipeline" className="btn">
            Cancelar
          </Link>
        </div>
      </form>
    </section>
  );
}
