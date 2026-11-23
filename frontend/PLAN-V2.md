# Traza Ingresos v2 — Plan de trabajo (orquestado)

Objetivo: (1) rediseño visual con **tema claro y oscuro**, (2) nueva vista **RRHH**, (3) nueva vista **Capacitación**.
Jefatura y Logística conservan su funcionalidad; solo cambian en lo visual.

Documentos base: `ARQUITECTURA.md` (modelo, reglas, rutas), `DISENO-VISUAL.md` (sistema visual actual, se reemplaza
en lo que diga este plan), `../contexto-ingresos.md` (proceso AS-IS / TO-BE).

## Reglas para no pisarse

- Cada agente edita **solo** los archivos de su paquete. Si necesita algo de otro, lo deja escrito en su reporte final.
- Nadie toca `services/mock/generarIngresos.ts` ni cambia el orden de llamadas al azar existentes: los números de
  Jefatura y Logística (y los tests de paridad) no deben moverse. Datos nuevos usan una **semilla propia nueva**
  (`20261114` para RRHH/personas, `20261115` para capacitación).
- Al terminar: `npm run typecheck` y `npm test` deben pasar (desde `frontend/`). No hacer commits: los hace el orquestador.
- No iniciar otro servidor de desarrollo: ya hay uno en `http://localhost:5173` con recarga en caliente.
- Textos en español de Chile, mismo tono que el resto. Formatos de `domain/fechas.ts` (`12 nov`, `D+5`, coma decimal).

## Fase 1 (en paralelo)

### Paquete T — Tema claro/oscuro y refinamiento visual

Dueño de: `src/styles/**`, `src/app/AppShell.module.css`, todos los `*.module.css` de `src/features/**` y
`src/components/**`, archivos nuevos `src/app/tema.tsx` y `src/components/graficos/*` (solo valores visuales).
Puede tocar TSX de `src/components/**` y `src/features/jefatura|logistica|avisos/**` **solo para clases y estilos**,
sin cambiar lógica, datos ni textos.

- `tokens.css`: dos juegos de valores con los **mismos nombres de token**. Claro por defecto en `:root`; oscuro en
  `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) {…} }` y en `:root[data-theme="dark"]`.
  `color-scheme` acorde. Sin colores literales fuera de `tokens.css` (los SVG de gráficos usan `var(--…)`).
- Dirección: **claro** = fondo #F6F7F9, superficies blancas, bordes suaves, sombra ligera; **oscuro** = grafito
  neutro (sin tinte azul), p. ej. fondo #111214 / superficie #1A1B1E. Marca **índigo** (#4F46E5 claro; versión más
  luminosa en oscuro) y secundario teal. Semáforo verde/ámbar/rojo con tinta y fondo suave en ambos temas.
  Contraste WCAG AA (texto ≥ 4.5:1, gráficos ≥ 3:1) verificado en ambos temas.
- Afinar: jerarquía tipográfica, espaciados, tarjetas KPI (sin degradados pesados), tablas más legibles, estados
  hover/foco visibles, chips. Resolver dos detalles detectados: (a) en Grupos › "Tareas vencidas" las celdas con 0
  no deben verse rojas/ámbar (0 vencidas = neutro), (b) en Seguimiento la columna fija del nombre del técnico debe
  verse siempre al hacer scroll.
- `src/app/tema.tsx` exporta `TemaProvider` (lee/guarda `traza.tema` = `"sistema" | "claro" | "oscuro"` en
  localStorage con try/catch, aplica `data-theme` en `<html>`; "sistema" quita el atributo) y `SelectorTema`
  (control compacto de 3 opciones con íconos, accesible). **No los monta**: lo hace el orquestador.
- Actualiza `index.html` (`meta color-scheme` = `light dark`, `theme-color` con media) si corresponde.

### Paquete B — Base de dominio, servicios y navegación para RRHH y Capacitación

Dueño de: `src/domain/**` (archivos nuevos `rrhh.ts`, `capacitacion.ts` y ampliaciones de `types.ts`),
`src/services/**` (excepto `generarIngresos.ts`), `src/app/rutas.tsx`, `src/app/SesionContext.tsx`,
`src/app/AppShell.tsx`, `src/app/App.tsx`. Crea esqueletos `src/features/rrhh/RrhhLayout.tsx` y
`src/features/capacitacion/CapacitacionLayout.tsx` con páginas vacías ("En construcción") para cada ruta.
Tests nuevos en `src/domain/__tests__/` y `src/services/mock/__tests__/` (o donde estén los actuales).

**Roles y navegación**
- `Rol` = `"jefatura" | "logistica" | "rrhh" | "capacitacion"`. El selector "Vista" de la barra lateral pasa a 4
  opciones (Jefatura de proyecto · RRHH · Capacitación · Logística / Bodega). Bajadas:
  RRHH = "RRHH · Personas y órdenes de ingreso"; Capacitación = "Capacitación · Cursos de inducción".
- "Operando como" se muestra en Logística, RRHH y Capacitación con las personas del área (agregar personas de
  ejemplo de RRHH y Capacitación en `maestros.ts` si no existen; la persona por defecto se elige por rol).
- Rutas: `/rrhh` → `/rrhh/pipeline`; `/rrhh/pipeline`, `/rrhh/nuevo`, `/rrhh/personas/:ingresoId`,
  `/rrhh/cumplimiento`. `/capacitacion` → `/capacitacion/agenda`; `/capacitacion/agenda`,
  `/capacitacion/sesiones/:sesionId`, `/capacitacion/bloqueos`, `/capacitacion/cumplimiento`.

**RRHH: datos de la persona y orden de ingreso**
- Ampliar `Tecnico` con datos de ficha: `rut`, `telefono`, `email`, `fechaNacimiento?`, `direccion?`, `comuna?`,
  `contactoEmergencia?` ({nombre, telefono}), `licenciaClaseB` (bool), `preocupacional` ({fecha, resultado:
  "aprobado"|"pendiente"|"rechazado"}). `tallas` pasa a admitir faltantes (`calzado: number | null`,
  `ropa: TallaRopa | null`). Generar con semilla `20261114` (nombres y RUT válidos con dígito verificador); dejar
  a propósito ~4 fichas con datos incompletos (tallas o contacto) para las alertas.
- `domain/rrhh.ts`: `camposFaltantes(tecnico)` → lista de campos obligatorios vacíos; `etapaRrhh(ingreso)` →
  `"preocupacional" | "preaviso" | "contrato" | "listo_dia_d" | "ingresado" | "cancelado"`; métricas de RRHH
  (`metricasRrhh(ingresos, hoy)`: anticipación del pre-aviso en días hábiles respecto del Día D con meta ≥ 3,
  % contratos a tiempo, órdenes con datos faltantes, promedio de anticipación por grupo). Con tests.
- API (agregar a `IngresosApi`, implementar en mock y en `httpApi.ts` con los endpoints REST equivalentes,
  documentados al final de este archivo):
  - `crearIngreso(input: NuevoIngresoInput & Actor): Promise<Ingreso>` — datos del técnico + proyecto, cargo,
    Día D, fecha de pre-aviso. Valida (RUT, Día D hábil y ≥ hoy, campos obligatorios) con `ApiError("validacion",
    …, {campos})`. Asigna o crea el `Grupo` del Día D. Genera las 15 tareas con plazos desde D, responsables por
    área y deja la orden en etapa pre-aviso. Las solicitudes de Logística deben aparecer para el nuevo ingreso
    (reusar la lógica de `generarLogistica`/`solicitudes.ts`).
  - `actualizarTecnico(ingresoId, cambios: Partial<datos de ficha> & Actor): Promise<Ingreso>`.
  - `cerrarTarea(input: { ingresoId, tareaDefId, fecha? } & Actor): Promise<Ingreso>` — genérico para tareas que
    no son de Logística (contrato, agenda, cursos…). Rechaza si la tarea está bloqueada (`linea_bloqueada` no:
    usar nuevo código `tarea_bloqueada`) o si es de Logística (`validacion`).
  - `cancelarIngreso(ingresoId, motivo, actor): Promise<Ingreso>`.
- Hooks nuevos en `queries.ts` con invalidación de todo lo derivado (ingresos, solicitudes, catastro, avisos y lo de
  capacitación).

**Capacitación: sesiones de curso**
- Tipos: `SesionCurso { id, cursoId: "achs"|"caemOn"|"facil"|"caemPr", grupoId, fecha, horaInicio, horaFin,
  lugar, modalidad: "presencial"|"online", relatorId?: PersonaId, encargadoId: PersonaId (persona a cargo),
  cupo, inscritos: AsistenciaCurso[] }`, `AsistenciaCurso { ingresoId, estado: "inscrito"|"asistio"|"aprobado"|
  "reprobado"|"ausente"|"reprogramado", nota?, motivo? }`.
- Mock (semilla `20261115`): una sesión por curso y grupo en la fecha del plazo de la tarea; estados de asistencia
  **coherentes con las tareas ya generadas** (tarea cerrada ⇒ "aprobado" en su sesión; abierta y fecha pasada ⇒
  "inscrito" o "ausente"). Si la fecha cae fuera de la sesión por atraso, crear la sesión en `cerradaEl`.
- `domain/capacitacion.ts`: `bloqueosCaemPractico(ingresos)` (quién no puede hacer el CAEM práctico y por qué:
  falta EPP → Logística, falta CAEM online → Capacitación, con días de atraso y solicitud de EPP asociada),
  `semanaDe(fecha)` / agrupación por semana hábil, `metricasCapacitacion(ingresos, sesiones, hoy)` (% cursos a
  tiempo por curso, reprogramaciones, días promedio D → fin de inducción [Fácil y CAEM práctico cerrados],
  asistencia). Con tests.
- API: `listSesiones(filtro?: { desde?, hasta?, cursoId?, grupoId? })`, `getSesion(id)`,
  `registrarAsistencia({ sesionId, ingresoId, estado, nota?, motivo? } & Actor)` — "aprobado" cierra la tarea del
  curso con la fecha de la sesión (respeta bloqueos → `tarea_bloqueada`); `reprogramarCurso({ ingresoId, cursoId,
  sesionDestinoId | nuevaFecha, motivo } & Actor)`; `crearSesion(...)`. Hooks en `queries.ts`.

**Contrato para la fase 2**: al final de su trabajo, el paquete B agrega al pie de este archivo la sección
"Contrato publicado" con firmas exactas de tipos, métodos de API, funciones de dominio y hooks.

## Fase 2 (en paralelo, tras integrar la fase 1)

### Paquete R — Vista RRHH  (dueño de `src/features/rrhh/**`)
Pipeline (tablero por etapa con filtros proyecto/grupo/búsqueda y alertas de datos faltantes) · Nueva orden de
ingreso (formulario con validación en línea y vista previa de los plazos que se generarán por área) · Ficha de
persona (datos editables, tallas, preocupacional, checklist de sus 15 tareas en solo lectura salvo las de RRHH,
botón cerrar contrato, cancelar ingreso) · Cumplimiento de RRHH (KPIs y tabla por grupo).

### Paquete K — Vista Capacitación  (dueño de `src/features/capacitacion/**`)
Agenda semanal (calendario lunes–viernes con navegación de semanas, sesiones por curso con color por curso, cupo y
encargado) · Detalle de sesión con registro de asistencia por técnico y reprogramación · Bloqueos del CAEM práctico
(tabla con causa, área responsable, enlace a la solicitud de EPP en modo lectura) · Cumplimiento de Capacitación.

Ambos usan los componentes compartidos (`Panel`, `Chip`, `Boton`, `Campo`, `Drawer`, `Toast`, `MarcaTarea`…) y
los tokens del tema; nada de colores literales. Deben verse bien en claro y oscuro y a 1440 px y 390 px de ancho.

## Fase 3
Revisión independiente con Codex, correcciones, verificación visual de todas las rutas en ambos temas.

---
## Contrato publicado

Fuente de verdad: `src/domain/types.ts`, `src/services/api.ts`, `src/domain/rrhh.ts`, `src/domain/capacitacion.ts`,
`src/domain/constantes.ts` (sección "v2") y `src/services/queries.ts`. Lo que sigue es el resumen exacto.
Nada existente cambió de forma: solo se agregaron tipos, campos, métodos y hooks.

### 1. Tipos nuevos o ampliados (`domain/types.ts`)

```ts
type SesionCursoId = string;
type Rol = "jefatura" | "logistica" | "rrhh" | "capacitacion";

interface Tallas { calzado: number | null; ropa: TallaRopa | null }   // null = RRHH aún no la registra
interface ContactoEmergencia { nombre: string; telefono: string }
type ResultadoPreocupacional = "aprobado" | "pendiente" | "rechazado";
interface Preocupacional { fecha: ISODate; resultado: ResultadoPreocupacional }

/** Datos de ficha que mantiene RRHH. "" en rut/telefono/email = dato faltante. */
interface DatosFicha {
  nombre: string; cargo: Cargo;
  rut: string;            // normalizado "12.345.678-5" (DV en mayúscula, "K")
  telefono: string;       // "+56 9 1234 5678"
  email: string;
  fechaNacimiento?: ISODate; direccion?: string; comuna?: string;
  contactoEmergencia?: ContactoEmergencia;
  licenciaClaseB: boolean;
  preocupacional: Preocupacional;
  tallas: Tallas;
}
interface Tecnico extends DatosFicha { id: TecnicoId }      // Ingreso.tecnico y LineaSolicitud.tecnico
type CampoFicha = "rut" | "telefono" | "email" | "contactoEmergencia" | "calzado" | "ropa";

type EtapaRrhh = "preocupacional" | "preaviso" | "contrato" | "listo_dia_d" | "ingresado" | "cancelado";

type CursoId = "achs" | "caemOn" | "facil" | "caemPr";      // subconjunto de TareaDefId
type ModalidadCurso = "presencial" | "online";
type EstadoAsistencia = "inscrito" | "asistio" | "aprobado" | "reprobado" | "ausente" | "reprogramado";
interface AsistenciaCurso {
  ingresoId: IngresoId; estado: EstadoAsistencia;
  nota?: number;                    // 1,0–7,0
  motivo?: string;                  // ausencia, reprobación o reprogramación
  reprogramadaA?: SesionCursoId;    // solo en "reprogramado"
}
interface SesionCurso {
  id: SesionCursoId; cursoId: CursoId; grupoId: GrupoId; fecha: ISODate;
  horaInicio: string; horaFin: string;   // "09:00"
  lugar: string; modalidad: ModalidadCurso;
  relatorId?: PersonaId;                  // sin valor = relator externo (ACHS) o en línea
  encargadoId: PersonaId;                 // persona a cargo (Capacitación)
  cupo: number;
  inscritos: AsistenciaCurso[];           // nunca incluye ingresos cancelados
}
// TipoEventoSolicitud suma "linea_actualizada" (RRHH cambió tallas o cargo y se recalcularon ítems).
```

Reglas de asistencia: **vigente** = `inscrito | asistio | aprobado`; a lo más una vigente por técnico y curso entre
todas las sesiones. `ausente`, `reprobado` y `reprogramado` son historial (el técnico debe reprogramarse si no tiene
vigente). Sesión "realizada" = `fecha ≤ hoy`. Ocupan cupo todas salvo `reprogramado`.

Ítems de EPP sin talla en la ficha: `talla = "por definir"`, `skuId = "<item>:por-definir"`; no entran al catastro y
reservarlos da `validacion` ("Falta la talla … en su ficha (RRHH)"). Al registrar la talla se recalculan solos.

### 2. Constantes nuevas (`domain/constantes.ts`)

`AREA_DE_ROL: Record<Rol, AreaId | null>` (jefatura → null) · `CARGOS_VALIDOS` · `ETAPAS_RRHH: {id, nombre,
descripcion}[]` (orden del pipeline: Preocupacional, Pre-aviso, Contrato firmado, Listo para Día D, Ingresado,
Cancelado) · `ETIQUETA_ETAPA_RRHH` · `CAMPOS_FICHA: {id, nombre}[]` y `ETIQUETA_CAMPO_FICHA` (RUT, Teléfono, Correo,
Contacto de emergencia, Talla de calzado, Talla de ropa) · `TALLAS_CALZADO_FICHA` (35–47) · `TALLAS_ROPA_FICHA`
(S–XXL) · `TALLA_POR_DEFINIR = "por definir"` · `META_ANTICIPACION_PREAVISO = 3` · `CURSOS: CursoDef[]` y
`CURSO_POR_ID` (`{id, nombre, corto, modalidad, horaInicio, horaFin, lugar, cupo}`; ACHS 09–13 presencial cupo 15 ·
CAEM online 09–12 en línea cupo 30 · Fácil 14–18 presencial cupo 12 · CAEM práctico 09–17 presencial cupo 12) ·
`CURSO_IDS` (orden D+1…D+4) · `ETIQUETA_ESTADO_ASISTENCIA` (Inscrito, Asistió, Aprobado, Reprobado, Ausente,
Reprogramado) · `ESTADOS_ASISTENCIA_VIGENTES`.

### 3. Métodos nuevos de `IngresosApi` (`services/api.ts`)

Todos reciben `personaId` (Actor) y lanzan `ApiError`. Nuevo código **`tarea_bloqueada`** (HTTP 409,
`detalle.bloqueadaPor: TareaDefId[]`). En `validacion` de formularios, `detalle.campos: Record<campo, mensaje>`.

| Método | Entrada | Devuelve | Errores (campos en `detalle.campos`) |
|---|---|---|---|
| `crearIngreso(input)` | `NuevoIngresoInput & Actor` | `Ingreso` | `validacion` (nombre, rut, cargo, telefono, email, fechaNacimiento, contactoEmergencia, calzado, ropa, preocupacional, proyectoId, diaD, preAviso) |
| `actualizarTecnico(ingresoId, cambios)` | `CambiosFicha & Actor` | `Ingreso` | `no_encontrado`, `validacion` (mismos campos de ficha), `transicion_invalida` (cancelado) |
| `cerrarTarea(input)` | `CerrarTareaInput` | `Ingreso` | `no_encontrado`, `tarea_bloqueada`, `transicion_invalida` (ya cerrada / cancelado), `validacion` (tarea de Logística con `detalle.solicitudId`; `fecha` futura, anterior al pre-aviso o, en cursos, al Día D; curso con sesión futura con `detalle.sesionId`) |
| `cancelarIngreso(ingresoId, motivo, actor)` | `string`, `Actor` | `Ingreso` | `validacion` (motivo), `no_encontrado`, `transicion_invalida` (ya cancelado u operativo) |
| `listSesiones(filtro?)` | `FiltroSesiones` | `SesionCurso[]` (orden agenda) | |
| `getSesion(id)` | `SesionCursoId` | `SesionCurso` | `no_encontrado` |
| `registrarAsistencia(input)` | `RegistrarAsistenciaInput` | `SesionCurso` | `no_encontrado`, `validacion` (no inscrito, estado, nota, sesión futura con resultado), `transicion_invalida` (inscripción reprogramada, ya aprobado en otra sesión, deshacer aprobado con tareas dependientes cerradas, cancelado), `conflicto` (otra vigente: `detalle.sesionId`), `tarea_bloqueada` |
| `reprogramarCurso(input)` | `ReprogramarCursoInput` | `SesionCurso` (destino) | `validacion` (motivo, cursoId, destino, nuevaFecha), `no_encontrado`, `transicion_invalida` (curso aprobado / cancelado), `conflicto` (sin cupo) |
| `crearSesion(input)` | `CrearSesionInput` | `SesionCurso` | `validacion` (cursoId, grupoId, fecha, horario, cupo, modalidad, lugar, encargadoId, relatorId, ingresoIds) |

```ts
interface NuevoIngresoInput {
  tecnico: Pick<DatosFicha, "nombre" | "rut" | "cargo"> & Partial<Omit<DatosFicha, "nombre" | "rut" | "cargo">>;
  proyectoId: ProyectoId;
  diaD: ISODate;          // hábil y ≥ hoy
  preAviso?: ISODate;     // por defecto hoy; ≤ hoy y ≤ Día D
}
type CambiosFicha = Partial<DatosFicha>;            // tallas se reemplaza completo; "" en opcionales = quitar
interface CerrarTareaInput extends Actor { ingresoId: IngresoId; tareaDefId: TareaDefId; fecha?: ISODate }
interface FiltroSesiones { desde?: ISODate; hasta?: ISODate; cursoId?: CursoId; grupoId?: GrupoId; ingresoId?: IngresoId }
interface RegistrarAsistenciaInput extends Actor {
  sesionId: SesionCursoId; ingresoId: IngresoId;
  estado: Exclude<EstadoAsistencia, "reprogramado">; nota?: number; motivo?: string;
}
type ReprogramarCursoInput = Actor & { ingresoId: IngresoId; cursoId: CursoId; motivo: string } &
  ({ sesionDestinoId: SesionCursoId; nuevaFecha?: undefined } | { nuevaFecha: ISODate; sesionDestinoId?: undefined });
interface CrearSesionInput extends Actor {
  cursoId: CursoId; grupoId: GrupoId; fecha: ISODate; encargadoId: PersonaId;
  horaInicio?: string; horaFin?: string; lugar?: string; modalidad?: ModalidadCurso; relatorId?: PersonaId; cupo?: number;
  ingresoIds?: IngresoId[];   // sin otra vigente en el curso, sin el curso aprobado, fecha ≥ su Día D
}
```

Comportamiento clave:
- **crearIngreso**: obligatorios nombre, RUT válido (módulo 11, acepta "K"/"k" y cualquier formato; se guarda
  normalizado) y no usado por otro ingreso **vigente** (el de un cancelado se puede reutilizar), cargo, proyecto, Día D.
  Teléfono, correo, contacto y tallas pueden faltar (quedan como datos faltantes). Preocupacional por defecto
  `{ fecha: preAviso, resultado: "aprobado" }`; "rechazado" es error, "pendiente" deja la etapa en `preocupacional`.
  Grupo: si existe uno con ese Día D se usa; si no, se crea `{ id: "g<mes>-<día>", nombre: "Ingreso 7 dic", diaD }`
  (y aparece en `Contexto.grupos`, ordenado). Ids `ing-38`, `tec-38`… 15 tareas con `plazo = D + offset` hábiles y
  responsables por área (los mismos del mock). Logística: por cada tipo, línea nueva en la solicitud **abierta** del
  mismo grupo y proyecto (evento `linea_agregada`; si estaba `lista` vuelve a `en_preparacion`) o solicitud nueva
  (`creadaEl = hoy`, folio correlativo). Capacitación: inscrito en la sesión de cada curso del grupo en la fecha del
  plazo (se crea si no existe o está llena). Queda en estado `preaviso` / etapa `preaviso`.
- **actualizarTecnico**: si cambian tallas o cargo se recalculan los ítems de sus líneas no entregadas (lo que no
  cambia de SKU conserva su estado; evento `linea_actualizada`); siempre se refresca la copia del técnico en sus líneas.
- **cerrarTarea**: rechaza `epp`, `suite`, `herr` (`validacion`). Un curso con asistencia vigente se aprueba en esa
  sesión (fecha = la de la sesión; si es futura, `validacion`); sin asistencia vigente se cierra con `fecha`.
- **cancelarIngreso**: tareas `anulada`; líneas `anulada` (evento `linea_anulada`); la solicitud queda `anulada` si no le
  quedan líneas activas, o `entregada` si las restantes ya estaban entregadas; sus asistencias dejan de aparecer.
- **registrarAsistencia**: "aprobado" cierra la tarea del curso con la fecha de la sesión (CAEM práctico exige EPP y
  CAEM online cerrados → `tarea_bloqueada`). Pasar de "aprobado" a otro estado reabre la tarea salvo que una tarea que
  depende de ella (herr, cel, entrega para el CAEM práctico) ya esté cerrada → `transicion_invalida`.
- **reprogramarCurso**: destino con fecha ≥ hoy y ≥ Día D, del mismo curso, con cupo. Con `nuevaFecha` (hábil) se
  reutiliza una sesión del mismo curso y fecha con cupo (prefiere la del grupo) o se crea una copiando horario y lugar.
  La asistencia vigente de origen pasa a `reprogramado` (`motivo`, `reprogramadaA`); una `ausente`/`reprobado` previa
  queda como historial. Volver a una sesión donde estaba `reprogramado` reutiliza ese registro. Un técnico tiene a lo
  más un registro por sesión: si en la sesión destino quedó `ausente`/`reprobado`, `sesionDestinoId` da `validacion`
  (campo `destino`) y `nuevaFecha` busca o crea otra sesión. Los ingresos cancelados no ocupan cupo.
- **registrarAsistencia** con el curso ya aprobado: solo se puede cambiar la asistencia que lo aprobó; cualquier otra
  asistencia de ese curso da `transicion_invalida`.
- **Fechas**: toda fecha de entrada debe ser de calendario real (`esFechaValida` en `domain/fechas.ts`; "2026-09-31" →
  `validacion`). `diasHabiles`/`sumarHabiles` lanzan `RangeError` ante fechas inválidas en vez de colgarse.
- **Tallas sin SKU en bodega** (calzado 35–37 o 46–47, ropa XXL): al crear la orden o cambiar tallas se crea el SKU con
  stock 0, de modo que el catastro lo muestra como faltante por comprar. `ajustarStock` también crea cualquier SKU
  válido del catálogo que aún no exista (ítem con control de stock y talla admitida); los demás dan `no_encontrado`.

### 4. Endpoints REST nuevos (base `/api/v1`, implementados en `services/http/httpApi.ts`)

| Método TS | HTTP | Ruta | Cuerpo | Respuesta | Errores |
|---|---|---|---|---|---|
| crearIngreso | POST | `/ingresos` | `NuevoIngresoInput & { personaId }` | `Ingreso` (201) | 422 |
| actualizarTecnico | PATCH | `/ingresos/:id/tecnico` | `CambiosFicha & { personaId }` | `Ingreso` | 404, 409 transicion_invalida, 422 |
| cerrarTarea | POST | `/ingresos/:id/tareas/:tareaDefId/cierre` | `{ personaId, fecha? }` | `Ingreso` | 404, 409 tarea_bloqueada / transicion_invalida, 422 |
| cancelarIngreso | POST | `/ingresos/:id/cancelacion` | `{ personaId, motivo }` | `Ingreso` | 404, 409 transicion_invalida, 422 |
| listSesiones | GET | `/capacitacion/sesiones?desde&hasta&cursoId&grupoId&ingresoId` | | `SesionCurso[]` | |
| getSesion | GET | `/capacitacion/sesiones/:id` | | `SesionCurso` | 404 |
| crearSesion | POST | `/capacitacion/sesiones` | `CrearSesionInput` | `SesionCurso` (201) | 409 conflicto, 422 |
| registrarAsistencia | PUT | `/capacitacion/sesiones/:id/asistencia/:ingresoId` | `{ personaId, estado, nota?, motivo? }` | `SesionCurso` | 404, 409 conflicto / transicion_invalida / tarea_bloqueada, 422 |
| reprogramarCurso | POST | `/capacitacion/reprogramaciones` | `ReprogramarCursoInput` | `SesionCurso` (destino) | 404, 409 conflicto / transicion_invalida, 422 |

### 5. Funciones de dominio

`domain/rrhh.ts`:
```ts
calcularDvRut(cuerpo: number | string): string                 // "0"–"9" | "K"
formatearRut(cuerpo: number | string, dv: string): string      // "12.345.678-5"
normalizarRut(texto: string): string | null                    // null si formato o DV inválido
validarRut(texto: string): boolean
camposFaltantes(t: Tecnico): CampoFicha[]                      // en orden de CAMPOS_FICHA
validarEmail(s: string): boolean;  validarTelefono(s: string): boolean   // ≥ 8 dígitos
type ErroresCampos = Partial<Record<string, string>>
validarFicha(d: Partial<DatosFicha>, op: { hoy; rutsVigentes?: ReadonlyMap<rut, IngresoId>; ingresoId? }): ErroresCampos
validarNuevoIngreso(input: { tecnico: Partial<DatosFicha>; proyectoId; diaD; preAviso? },
                    op: { hoy; proyectos: {id}[]; feriados?; rutsVigentes? }): ErroresCampos   // mismas reglas que el mock
etapaRrhh(i: Ingreso): EtapaRrhh
plazosDesdeDiaD(diaD: ISODate, feriados?): { tareaDefId; areaId; nombre; offset; plazo }[]   // vista previa, por offset
anticipacionPreaviso(i: Pick<Ingreso, "preAviso" | "diaD">, feriados?): number               // días hábiles
metricasRrhh(ingresos: readonly Ingreso[], hoy: ISODate, feriados?): MetricasRrhh
```
`etapaRrhh`, en orden: cancelado → `preocupacional` (resultado ≠ aprobado) → `preaviso` (contrato sin cerrar, aunque
ya haya llegado el Día D) → `ingresado` (`resumen.dia ≥ 0`) → `listo_dia_d` (todas las tareas con offset ≤ 0 cerradas)
→ `contrato`.

`MetricasRrhh = { ordenes; anticipacion: { promedio: number | null; meta: 3; cumplen; total; pct; nivel };
contratos: { aTiempo; tarde; vencidos; exigibles; pct; nivel }; datosFaltantes: { ordenes; ingresoIds;
porCampo: Record<CampoFicha, number> }; porEtapa: Record<EtapaRrhh, number> (incluye cancelados);
porGrupo: FilaRrhhGrupo[] }` y `FilaRrhhGrupo = { grupoId; diaD; ordenes; anticipacionPromedio; anticipacionMinima;
bajoMeta; contratosATiempo; contratosExigibles; pctContratos: number | null; conDatosFaltantes }` (por Día D).
Contratos exigibles = plazo ≤ hoy (idéntico al cumplimiento de RRHH: 23 / 32 = 72 %). Anticipación = misma regla que
"Aviso con anticipación" (28 de 36).

`domain/capacitacion.ts`:
```ts
esCursoId(id: string): id is CursoId
semanaDe(fecha): SemanaHabil            // { inicio (lunes), fin (viernes), dias[5], etiqueta "9–13 nov" | "30 nov – 4 dic" }
                                        // sábado y domingo → semana siguiente
sumarSemanas(semana: SemanaHabil | ISODate, n: number): SemanaHabil
compararSesiones(a, b): number          // fecha, hora, curso
agruparPorSemana(sesiones): { semana: SemanaHabil; sesiones: SesionCurso[] }[]
esVigente(e: EstadoAsistencia): boolean
resumenSesion(s, hoy): { ocupados; cupoLibre; porEstado: Record<EstadoAsistencia, number>; realizada; sinRegistrar }
historialCurso(sesiones, ingresoId, cursoId): { sesion; asistencia }[]     // cronológico
asistenciaVigente(sesiones, ingresoId, cursoId): { sesion; asistencia } | null
bloqueosCaemPractico(ingresos, hoy, feriados?): BloqueoCaem[]            // del más urgente al menos
metricasCapacitacion(ingresos, sesiones, hoy, feriados?): MetricasCapacitacion
```
`BloqueoCaem = { ingresoId; tecnico; proyectoId; grupoId; diaD; plazoCaem; diasParaCaem (hábiles desde hoy,
negativo = atrasado); atrasoCaem; nivel: "crit" (≤ 1 día) | "warn" (≤ 3) | "ok"; causas: CausaBloqueoCaem[] }`,
`CausaBloqueoCaem = { tareaDefId: "epp" | "caemOn"; areaId ("logistica" | "capacitacion"); plazo; estado: EstadoTarea;
atraso; solicitudId?; lineaId? }` (solicitud y línea solo en EPP, para enlazar a `/logistica/solicitudes/:id`).

`MetricasCapacitacion = { porCurso: MetricasCurso[]; cursos: { aTiempo; exigibles; pct; nivel }; reprogramaciones;
ausencias; reprobaciones; induccion: { terminados; promedioDias: number | null; meta: 4; dentroDeMeta; pct };
asistencia: { registradas; presentes; ausentes; sinRegistrar; pct } }` con `MetricasCurso = { cursoId; nombre;
exigibles; aTiempo; tarde; vencidas; bloqueadas; pct; nivel; reprogramaciones; ausencias; reprobaciones }`.
Exigibles = plazo ≤ hoy, no anuladas, no bloqueadas (cursos + agenda = 118 / 133 del área). Inducción = días hábiles
de D al último cierre entre Fácil y CAEM práctico.

Otras: `domain/reglasIngreso.ts` → `completarTecnico(t, preAviso): Tecnico` y tipo `TecnicoHechos`;
`domain/solicitudes.ts` → `tallaPorDefinir(item): boolean`.

### 6. Hooks (`services/queries.ts`)

| Hook | Clave / variables | Notas |
|---|---|---|
| `useSesiones(filtro?: FiltroSesiones)` | `["sesiones", filtro]` | |
| `useSesionCurso(id)` | `["sesion-curso", id]` | no confundir con `useSesion()` de `app/SesionContext` |
| `useCrearIngreso()` | `mutate(NuevoIngresoInput)` → `Ingreso` | invalida también `["contexto"]` (grupo nuevo) |
| `useActualizarTecnico()` | `mutate({ ingresoId, cambios: CambiosFicha })` → `Ingreso` | |
| `useCerrarTarea()` | `mutate({ ingresoId, tareaDefId, fecha? })` → `Ingreso` | |
| `useCancelarIngreso()` | `mutate({ ingresoId, motivo })` → `Ingreso` | |
| `useRegistrarAsistencia()` | `mutate({ sesionId, ingresoId, estado, nota?, motivo? })` → `SesionCurso` | |
| `useReprogramarCurso()` | `mutate({ ingresoId, cursoId, motivo, sesionDestinoId \| nuevaFecha })` → `SesionCurso` destino | |
| `useCrearSesion()` | `mutate(Omit<CrearSesionInput, "personaId">)` → `SesionCurso` | |

Todas agregan el `personaId` de la sesión. Las de ingreso escriben `["ingresos", id]`; las de sesión
`["sesion-curso", id]`. Todas (y las de Logística existentes) invalidan `CLAVES_DERIVADAS` = `ingresos`,
`solicitudes`, `solicitud`, `catastro`, `logistica-resumen`, `avisos`, `logistica-actividad`, `sesiones`,
`sesion-curso`. Bloqueos, etapas y métricas se calculan en el cliente con las funciones de §5 sobre `useIngresos()` y
`useSesiones()`.

### 7. Sesión, roles, rutas y personas

- `app/SesionContext.tsx`: `useSesion()` → `{ sesion: { rol, personaId }, setRol, setPersona }`; cada rol recuerda su
  persona (localStorage `traza.sesion`, compatible con el formato anterior). `PERSONA_POR_DEFECTO: Record<Rol,
  PersonaId>` = jefatura `jefatura-proyecto` · rrhh `daniela-rojas` · capacitacion `marcela-fuentes` · logistica
  `jorge-munoz`. `portadaDe(rol)`, `rolDeRuta(pathname)`.
- "Operando como" aparece en RRHH, Capacitación y Logística con las personas del área (`AREA_DE_ROL`).
- Personas de ejemplo: **RRHH** Daniela Rojas (`daniela-rojas`, responsable de las tareas de contrato), Constanza Pino
  (`constanza-pino`), Gabriel Ortiz (`gabriel-ortiz`). **Capacitación** Marcela Fuentes (`marcela-fuentes`,
  responsable de las tareas de Capacitación; encargada), Tomás Aguilera (`tomas-aguilera`, relator de Fácil y CAEM
  práctico), Javiera Núñez (`javiera-nunez`, encargada). Encargado por grupo: alterna Marcela / Javiera.
  **Logística** Jorge Muñoz, Camila Vera. TI `felipe-contreras` (para cerrar "cuenta" y "cel").
- Rutas (esqueletos "En construcción" en `features/rrhh/*Page.tsx` y `features/capacitacion/*Page.tsx`, con pestañas
  en `RrhhLayout` / `CapacitacionLayout`): `/rrhh` → `/rrhh/pipeline` (`PipelinePage`), `/rrhh/nuevo`
  (`NuevoIngresoPage`), `/rrhh/personas/:ingresoId` (`PersonaPage`), `/rrhh/cumplimiento` (`CumplimientoRrhhPage`);
  `/capacitacion` → `/capacitacion/agenda` (`AgendaPage`), `/capacitacion/sesiones/:sesionId` (`SesionPage`),
  `/capacitacion/bloqueos` (`BloqueosPage`), `/capacitacion/cumplimiento` (`CumplimientoCapacitacionPage`).
  Los paquetes R y K reemplazan el contenido de esas páginas y pueden editar los textos de las pestañas.

### 8. Datos de ejemplo (corte 12 nov 2026)

- Fichas (semilla 20261114): 37 RUT válidos y únicos, contacto, nacimiento, dirección/comuna, licencia (~80 %),
  preocupacional aprobado en la fecha del pre-aviso. Datos faltantes en 4 fichas de técnicos que aún no ingresan:
  `ing-31` Carlos Ibáñez (teléfono), `ing-32` Marco Cáceres (correo y contacto), `ing-33` Sergio Alarcón (correo),
  `ing-35` Eduardo Hidalgo (contacto). Ninguna ficha de ejemplo tiene tallas faltantes (para no mover Logística); las
  tallas "por definir" aparecen al crear una orden sin tallas.
- Etapas RRHH: preaviso 4 · contrato 5 · listo_dia_d 0 · ingresado 27 · cancelado 1.
- Sesiones (semilla 20261115): 33 = 4 cursos × 7 grupos + 5 adicionales por cursos cerrados con atraso. Ids
  `ses-<grupoId>-<cursoId>` (p. ej. `ses-g11-9-facil`) y adicionales `ses-<grupoId>-<cursoId>-<fecha>[-n]`.
  6 reprogramaciones (motivo "Sin EPP entregado a la fecha del curso…" en CAEM práctico). Hoy (12 nov) hay sesiones
  de Fácil (g11-9, 1 técnico sin registrar) y de CAEM online adicional; mañana el CAEM práctico de g11-9 con 2
  técnicos sin EPP (bloqueos críticos). Bloqueos CAEM: 11 técnicos (2 críticos).

