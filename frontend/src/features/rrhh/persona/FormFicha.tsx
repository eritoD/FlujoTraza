/**
 * Datos de la ficha (useActualizarTecnico): persona, contacto, tallas y preocupacional.
 * Envía solo lo que cambió; valida en línea con validarFicha y marca los errores del servidor.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Boton } from "@/components/Boton";
import { mensajeDeError } from "@/components/EstadoCarga";
import { useToast } from "@/components/Toast";
import { CARGOS_VALIDOS, TALLAS_CALZADO_FICHA, TALLAS_ROPA_FICHA } from "@/domain/constantes";
import { normalizarRut, validarFicha, type ErroresCampos } from "@/domain/rrhh";
import type { Cargo, Contexto, Ingreso, ResultadoPreocupacional, TallaRopa } from "@/domain/types";
import { ApiError } from "@/services/api";
import { useActualizarTecnico } from "@/services/queries";
import { CampoForm } from "../comun/CampoForm";
import { Franja } from "../comun/Franja";
import { cambiosFicha, formularioDeTecnico, type FormularioFicha } from "../logica";
import css from "./persona.module.css";

type Clave = keyof FormularioFicha;
const CLAVE_ERROR: Partial<Record<Clave, string>> = {
  contactoNombre: "contactoEmergencia",
  contactoTelefono: "contactoEmergencia",
  preocupacionalResultado: "preocupacional",
  preocupacionalFecha: "preocupacional",
};
const claveError = (k: Clave) => CLAVE_ERROR[k] ?? k;

interface Props {
  ingreso: Ingreso;
  contexto: Contexto;
  /** RUT normalizado → ingreso vigente (para detectar duplicados). */
  rutsVigentes: ReadonlyMap<string, string>;
}

export function FormFicha({ ingreso: t, contexto: ctx, rutsVigentes }: Props) {
  const actualizar = useActualizarTecnico();
  const toast = useToast();
  const [f, setF] = useState<FormularioFicha>(() => formularioDeTecnico(t.tecnico));
  const [tocados, setTocados] = useState<Partial<Record<string, boolean>>>({});
  const [intentado, setIntentado] = useState(false);
  const [errServidor, setErrServidor] = useState<ErroresCampos>({});
  const [errGeneral, setErrGeneral] = useState<string | null>(null);
  const [enfocar, setEnfocar] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  const soloLectura = t.cancelado;
  const ocupado = actualizar.isPending;
  const deshabilitado = soloLectura || ocupado;

  const cambios = useMemo(() => cambiosFicha(t.tecnico, f), [t.tecnico, f]);
  const hayCambios = Object.keys(cambios).length > 0;
  const errLocal = validarFicha(cambios, { hoy: ctx.hoy, rutsVigentes, ingresoId: t.id });
  const errores: ErroresCampos = { ...errLocal, ...errServidor };
  const visible = (c: string) => (intentado || tocados[c] ? errores[c] : undefined);
  const cambianTallas = "tallas" in cambios;

  useEffect(() => {
    if (enfocar) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [enfocar]);

  const cambiar = <K extends Clave>(k: K, v: FormularioFicha[K]) => {
    setF((p) => ({ ...p, [k]: v }));
    const ce = claveError(k);
    if (errServidor[ce]) setErrServidor(({ [ce]: _, ...r }) => r);
  };
  const tocar = (k: Clave) => setTocados((s) => ({ ...s, [claveError(k)]: true }));
  const texto = (k: Clave) => ({
    value: f[k] as string,
    onChange: (e: { target: { value: string } }) => cambiar(k, e.target.value as never),
    onBlur: () => tocar(k),
    disabled: deshabilitado,
  });

  const descartar = () => {
    setF(formularioDeTecnico(t.tecnico));
    setTocados({});
    setIntentado(false);
    setErrServidor({});
    setErrGeneral(null);
  };

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (!hayCambios) return;
    setIntentado(true);
    setErrGeneral(null);
    if (Object.keys(errLocal).length) {
      setEnfocar((n) => n + 1);
      return;
    }
    try {
      const r = await actualizar.mutateAsync({ ingresoId: t.id, cambios });
      setF(formularioDeTecnico(r.tecnico));
      setTocados({});
      setIntentado(false);
      toast(
        cambianTallas
          ? "Ficha guardada. Logística ya ve las tallas nuevas en el EPP pendiente."
          : `Ficha de ${r.tecnico.nombre} guardada.`,
      );
    } catch (err) {
      const campos = err instanceof ApiError && err.codigo === "validacion" ? (err.detalle?.campos as ErroresCampos | undefined) : undefined;
      if (campos && Object.keys(campos).length) {
        setErrServidor(campos);
        setEnfocar((n) => n + 1);
      } else setErrGeneral(mensajeDeError(err));
    }
  };

  return (
    <form ref={formRef} className={`panel ${css.ficha}`} onSubmit={guardar} noValidate aria-labelledby="ficha-titulo">
      <div className="panel-h">
        <div>
          <h2 id="ficha-titulo">Datos de la ficha</h2>
          <p>{soloLectura ? "Ingreso cancelado: la ficha queda en solo lectura." : "RRHH mantiene estos datos. Las demás áreas los leen desde aquí."}</p>
        </div>
      </div>

      <fieldset className={css.grupoCampos} disabled={soloLectura}>
        <legend>Persona</legend>
        <div className={css.grilla}>
          <CampoForm id="fi-nombre" etiqueta="Nombre completo" obligatorio error={visible("nombre")} className={css.ancho2}>
            {(a) => <input {...a} {...texto("nombre")} autoComplete="off" />}
          </CampoForm>
          <CampoForm id="fi-rut" etiqueta="RUT" obligatorio error={visible("rut")}>
            {(a) => (
              <input
                {...a}
                {...texto("rut")}
                autoComplete="off"
                onBlur={() => {
                  tocar("rut");
                  const n = normalizarRut(f.rut);
                  if (n && n !== f.rut) cambiar("rut", n);
                }}
              />
            )}
          </CampoForm>
          <CampoForm id="fi-cargo" etiqueta="Cargo" obligatorio error={visible("cargo")} ayuda={f.cargo !== t.tecnico.cargo ? "Cambiar el cargo recalcula la dotación de Logística." : undefined}>
            {(a) => (
              <select {...a} value={f.cargo} onChange={(e) => cambiar("cargo", e.target.value as Cargo)} disabled={deshabilitado}>
                {CARGOS_VALIDOS.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            )}
          </CampoForm>
          <CampoForm id="fi-fechaNacimiento" etiqueta="Fecha de nacimiento" opcional error={visible("fechaNacimiento")}>
            {(a) => <input {...a} type="date" {...texto("fechaNacimiento")} max={ctx.hoy} />}
          </CampoForm>
          <CampoForm id="fi-licencia" etiqueta="Licencia de conducir">
            {(a) => (
              <label className={css.check}>
                <input id={a.id} type="checkbox" checked={f.licenciaClaseB} onChange={(e) => cambiar("licenciaClaseB", e.target.checked)} disabled={deshabilitado} />
                Tiene licencia clase B
              </label>
            )}
          </CampoForm>
        </div>
      </fieldset>

      <fieldset className={css.grupoCampos} disabled={soloLectura}>
        <legend>Contacto</legend>
        <div className={css.grilla}>
          <CampoForm id="fi-telefono" etiqueta="Teléfono" error={visible("telefono")}>
            {(a) => <input {...a} type="tel" {...texto("telefono")} placeholder="+56 9 1234 5678" autoComplete="off" />}
          </CampoForm>
          <CampoForm id="fi-email" etiqueta="Correo personal" error={visible("email")}>
            {(a) => <input {...a} type="email" {...texto("email")} placeholder="nombre@correo.cl" autoComplete="off" />}
          </CampoForm>
          <CampoForm id="fi-direccion" etiqueta="Dirección" opcional>
            {(a) => <input {...a} {...texto("direccion")} autoComplete="off" />}
          </CampoForm>
          <CampoForm id="fi-comuna" etiqueta="Comuna" opcional>
            {(a) => <input {...a} {...texto("comuna")} autoComplete="off" />}
          </CampoForm>
          <CampoForm id="fi-contactoNombre" etiqueta="Contacto de emergencia: nombre" error={visible("contactoEmergencia")}>
            {(a) => <input {...a} {...texto("contactoNombre")} autoComplete="off" />}
          </CampoForm>
          <CampoForm id="fi-contactoTelefono" etiqueta="Contacto de emergencia: teléfono">
            {(a) => (
              <input
                {...a}
                aria-invalid={visible("contactoEmergencia") ? true : undefined}
                aria-describedby={visible("contactoEmergencia") ? "fi-contactoNombre-error" : undefined}
                type="tel"
                {...texto("contactoTelefono")}
                placeholder="+56 9 1234 5678"
                autoComplete="off"
              />
            )}
          </CampoForm>
        </div>
      </fieldset>

      <fieldset className={css.grupoCampos} disabled={soloLectura}>
        <legend>Tallas para EPP</legend>
        <div className={css.grilla}>
          <CampoForm id="fi-calzado" etiqueta="Calzado" error={visible("calzado")}>
            {(a) => (
              <select {...a} value={f.calzado} onChange={(e) => cambiar("calzado", e.target.value)} disabled={deshabilitado}>
                <option value="">Sin registrar</option>
                {TALLAS_CALZADO_FICHA.map((n) => (
                  <option key={n} value={String(n)}>
                    {n}
                  </option>
                ))}
              </select>
            )}
          </CampoForm>
          <CampoForm id="fi-ropa" etiqueta="Ropa" error={visible("ropa")}>
            {(a) => (
              <select {...a} value={f.ropa} onChange={(e) => cambiar("ropa", e.target.value as TallaRopa | "")} disabled={deshabilitado}>
                <option value="">Sin registrar</option>
                {TALLAS_ROPA_FICHA.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            )}
          </CampoForm>
        </div>
        {cambianTallas ? (
          <Franja nivel="info">Al guardar, Logística recalcula los ítems de EPP aún no entregados con las tallas nuevas.</Franja>
        ) : (
          <p className="sub">Logística prepara el EPP con estas tallas.</p>
        )}
      </fieldset>

      <fieldset className={css.grupoCampos} disabled={soloLectura}>
        <legend>Examen preocupacional</legend>
        <div className={css.grilla}>
          <CampoForm id="fi-preocupacionalResultado" etiqueta="Resultado" error={visible("preocupacional")}>
            {(a) => (
              <select
                {...a}
                value={f.preocupacionalResultado}
                onChange={(e) => cambiar("preocupacionalResultado", e.target.value as ResultadoPreocupacional)}
                disabled={deshabilitado}
              >
                <option value="aprobado">Aprobado</option>
                <option value="pendiente">Pendiente de resultado</option>
                <option value="rechazado">Rechazado</option>
              </select>
            )}
          </CampoForm>
          <CampoForm id="fi-preocupacionalFecha" etiqueta="Fecha del examen">
            {(a) => <input {...a} type="date" {...texto("preocupacionalFecha")} max={ctx.hoy} />}
          </CampoForm>
        </div>
      </fieldset>

      {!soloLectura ? (
        <div className={css.barraGuardar} data-cambios={hayCambios ? "" : undefined}>
          {errGeneral ? (
            <Franja nivel="crit" role="alert" acciones={<Boton variante="link" onClick={() => setErrGeneral(null)}>Cerrar</Boton>}>
              No se pudo guardar. {errGeneral}
            </Franja>
          ) : null}
          <span className={css.estadoGuardar} aria-live="polite">
            {hayCambios
              ? `${Object.keys(cambios).length === 1 ? "1 cambio" : `${Object.keys(cambios).length} cambios`} sin guardar`
              : "Sin cambios"}
          </span>
          <Boton onClick={descartar} disabled={!hayCambios || ocupado}>
            Descartar
          </Boton>
          <Boton type="submit" variante="primario" disabled={!hayCambios || ocupado}>
            {ocupado ? "Guardando…" : "Guardar cambios"}
          </Boton>
        </div>
      ) : null}
    </form>
  );
}
