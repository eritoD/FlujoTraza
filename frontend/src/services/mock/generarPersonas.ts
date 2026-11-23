/**
 * Ficha de RRHH de los técnicos de ejemplo (PLAN-V2.md, paquete B): RUT válido, teléfono, correo,
 * nacimiento, dirección, contacto de emergencia, licencia clase B y preocupacional.
 *
 * Usa SOLO el tercer flujo de azar (semilla 20261114) y no toca tallas, cargo ni proyecto: los números de
 * Jefatura y Logística no cambian. Deja a propósito cuatro fichas incompletas (contacto, teléfono o correo)
 * entre los técnicos que aún no ingresan, para las alertas de datos faltantes de RRHH.
 */
import { formatearRut, calcularDvRut } from "@/domain/rrhh";
import type { IngresoHechos } from "@/domain/reglasIngreso";
import type { ISODate } from "@/domain/types";
import { CALLES, COMUNAS, CONTACTOS } from "./maestros";
import type { Azar } from "./rng";

/** "Matías Araya" → "matias.araya". */
function usuarioCorreo(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ".");
}

function telefonoMovil(azar: Azar): string {
  const a = azar.ri(1000, 9999);
  const b = azar.ri(1000, 9999);
  return `+56 9 ${a} ${b}`;
}

/** Fichas con datos faltantes: qué se deja vacío en cada una. */
const INCOMPLETAS: ((h: IngresoHechos) => void)[] = [
  (h) => delete h.tecnico.contactoEmergencia,
  (h) => (h.tecnico.telefono = ""),
  (h) => {
    h.tecnico.email = "";
    delete h.tecnico.contactoEmergencia;
  },
  (h) => (h.tecnico.email = ""),
];

/** Completa en el lugar la ficha de cada técnico (muta `hechos`). */
export function completarFichas(hechos: IngresoHechos[], azar: Azar, hoy: ISODate): void {
  const ruts = new Set<number>();
  for (const h of hechos) {
    let cuerpo = azar.ri(12_000_000, 21_999_999);
    while (ruts.has(cuerpo)) cuerpo++;
    ruts.add(cuerpo);
    const apellido = h.tecnico.nombre.split(" ").slice(-1)[0];
    const anio = azar.ri(1978, 2004);
    const mes = azar.ri(1, 12);
    const dia = azar.ri(1, 28);
    const [nombreContacto, parentesco] = azar.pick(CONTACTOS);
    const contacto = `${nombreContacto} ${apellido} (${parentesco})`;
    Object.assign(h.tecnico, {
      rut: formatearRut(cuerpo, calcularDvRut(cuerpo)),
      telefono: telefonoMovil(azar),
      email: `${usuarioCorreo(h.tecnico.nombre)}@correo.cl`,
      fechaNacimiento: `${anio}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`,
      direccion: `${azar.pick(CALLES)} ${azar.ri(100, 9800)}`,
      comuna: azar.pick(COMUNAS),
      contactoEmergencia: { nombre: contacto, telefono: telefonoMovil(azar) },
      licenciaClaseB: azar.rnd() < 0.8,
      // El pre-aviso sale cuando el preocupacional se aprueba.
      preocupacional: { fecha: h.preAviso, resultado: "aprobado" },
    });
  }

  // Cuatro fichas incompletas entre quienes aún no ingresan (son las que RRHH puede completar a tiempo).
  const candidatos = hechos.filter((h) => !h.cancelado && h.diaD > hoy);
  for (const quitar of INCOMPLETAS) {
    if (!candidatos.length) break;
    const [h] = candidatos.splice(azar.ri(0, candidatos.length - 1), 1);
    quitar(h);
  }
}
