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
(lo completa el paquete B)
