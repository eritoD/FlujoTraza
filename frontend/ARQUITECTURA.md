# Traza Ingresos — Arquitectura del frontend

Documento de diseño para implementar el frontend en paralelo. Quien tome un paquete de trabajo (sección 10) debe poder hacerlo leyendo este archivo, `src/domain/types.ts`, `src/services/api.ts` y el prototipo aprobado `../panel-jefatura.html`.

Fuentes: `../contexto-ingresos.md` (proceso, plazos, dependencias) y `../panel-jefatura.html` (vista de jefatura aprobada: look, lógica y textos).

Convenciones del documento: "prototipo" = `panel-jefatura.html`. "Día D" = día de ingreso del técnico. Todos los plazos son en **días hábiles** (lunes a viernes).

---

## 1. Qué se construye

| Vista | Usuario | Contenido |
|---|---|---|
| Jefatura de proyecto | Jefes de proyecto | Port fiel del prototipo (Resumen, Seguimiento por área, Grupos de ingreso, ficha del técnico) más un bloque nuevo de solicitudes a Logística y avisos |
| Logística / Bodega | Personal de bodega, no técnico | Bandeja de solicitudes, detalle de solicitud (tomar, avanzar, marcar faltantes, entregar) y catastro de necesidades contra stock |

Ambas vistas leen el mismo modelo (`Ingreso` como raíz) a través de una única interfaz de servicios, `IngresosApi`. Hoy la implementa un mock determinista en memoria; mañana, un cliente HTTP.

---

## 2. Stack

| Decisión | Elección | Por qué |
|---|---|---|
| Build | Vite (última estable) | Arranque inmediato, sin configuración, funciona con npm y Node 26 |
| UI | React 18.3 + TypeScript estricto | El prototipo es render por plantillas; React lo traduce 1:1 a componentes. Tipos estrictos porque varios agentes comparten el modelo |
| Rutas | react-router-dom 6 (`createBrowserRouter`) | Rutas anidadas con layout por vista y carga diferida por página |
| Datos | @tanstack/react-query 5 | Caché, estados de carga/error e invalidación tras mutaciones. Es lo que permite que la jefatura vea al instante lo que hizo bodega, y no cambia nada al pasar a backend real |
| Estilos | CSS plano: tokens globales + clases del prototipo copiadas tal cual + CSS Modules para lo nuevo | Conserva el look aprobado sin reinterpretarlo. Sin Tailwind ni librerías de componentes |
| Gráficos | SVG propio, como el prototipo | Son dos gráficos simples; una librería cambiaría el aspecto aprobado |
| Tipografía | `@fontsource/ibm-plex-sans` y `@fontsource/ibm-plex-mono` | Misma IBM Plex del prototipo, servida localmente (una intranet puede bloquear Google Fonts) |
| Pruebas | Vitest, solo para `src/domain` y el mock | La lógica de estados, plazos y métricas debe coincidir con el prototipo; se verifica con números de referencia (sección 11) |
| Estado global | Ninguna librería. Filtros en la URL, sesión en un Context | No hay estado de cliente que lo justifique |

Dependencias de producción: `react`, `react-dom`, `react-router-dom`, `@tanstack/react-query`, los dos `@fontsource`. Nada más.

Scripts de `package.json`: `dev` (vite), `build` (`tsc -b && vite build`), `preview`, `test` (`vitest run`), `typecheck` (`tsc -b --noEmit`).

Variables de entorno: `VITE_API_MODE` (`mock` por defecto, `http`), `VITE_API_URL` (base del backend), `VITE_MOCK_LATENCIA_MS` (por defecto 120).

Nota de despliegue: `createBrowserRouter` exige que el servidor devuelva `index.html` para cualquier ruta. Si se publica como archivos estáticos sin esa regla, basta cambiar a `createHashRouter` en `src/app/rutas.tsx`.

---

## 3. Árbol de carpetas

La columna "Paq." indica el paquete dueño del archivo (sección 10). Un archivo solo lo edita su dueño.

```
frontend/
├─ ARQUITECTURA.md                      este documento
├─ package.json                    0    dependencias y scripts
├─ vite.config.ts                  0    plugin react, alias "@" → src, config de vitest
├─ tsconfig.json / tsconfig.app.json / tsconfig.node.json   0   strict, noUnusedLocals, paths
├─ index.html                      0    <title>Traza Ingresos</title>, meta viewport, #root
├─ .gitignore                      0
└─ src/
   ├─ main.tsx                     0    monta <App/>, importa fuentes y estilos globales
   ├─ vite-env.d.ts                0
   │
   ├─ app/
   │  ├─ App.tsx                   0    proveedores: QueryClient, ApiProvider, SesionProvider, Tooltip, Toast, Router
   │  ├─ rutas.tsx                 0    tabla de rutas con carga diferida (sección 9)
   │  ├─ AppShell.tsx              0    barra superior común: marca, selector de vista, "Operando como", corte, etiqueta "Datos de ejemplo", indicador de avisos
   │  ├─ AppShell.module.css       0
   │  ├─ SesionContext.tsx         0    rol y persona actual; persiste en localStorage
   │  └─ NoEncontrado.tsx          0    página 404
   │
   ├─ styles/
   │  ├─ tokens.css                0    variables :root claro/oscuro, copiadas del prototipo, más las de sección 12
   │  ├─ base.css                  0    reset mínimo, body, .wrap, .num, .mono, foco visible
   │  └─ prototipo.css             0    TODAS las clases del prototipo sin renombrar (.panel, .kpis, .chip, .mk, .bars, .rules, .matrix, .drawer, .steps, tablas, .btn, .field…)
   │
   ├─ domain/                           lógica pura, sin React ni DOM
   │  ├─ types.ts                  0    tipos compartidos (ya escrito)
   │  ├─ constantes.ts             0    AREAS, TAREAS, ESTADOS_INGRESO, etiquetas de estados de solicitud, umbrales
   │  ├─ fechas.ts                 0    días hábiles sobre ISODate: sumarHabiles, diasHabiles, mismoDia, fmt ("12 nov"), fmtRel ("D−3"), fmtLargo
   │  ├─ reglasIngreso.ts          0    estado de tarea, estado de ingreso, ResumenIngreso (función derive del prototipo)
   │  ├─ filtros.ts                0    filtrarIngresos(ingresos, filtros, {ignorarEstado}), textoFiltrosActivos
   │  ├─ metricas.ts               0    statsArea, nivel, textoNivel, kpis, reglasDeFlujo, diasPorGrupo, pendientesPorResponsable, textoRecordatorio
   │  ├─ solicitudes.ts            0    derivar solicitudes desde ingresos, plazo y semáforo, máquina de estados, accionesDisponibles
   │  ├─ catastro.ts               0    construirCatastro(solicitudes, stock, catálogo, filtro)
   │  ├─ avisos.ts                 0    derivarAvisos, resumenLogistica
   │  └─ __tests__/                0    fechas, reglasIngreso, metricas (paridad con prototipo), solicitudes, catastro, avisos
   │
   ├─ services/
   │  ├─ api.ts                    0    interfaz IngresosApi (ya escrito)
   │  ├─ ApiProvider.tsx           0    Context con la implementación activa; hook useApi()
   │  ├─ crearApi.ts               0    elige mock o http según VITE_API_MODE
   │  ├─ queries.ts                0    hooks de lectura y mutación sobre react-query; claves e invalidaciones (sección 7.3)
   │  ├─ http/httpApi.ts           0    implementación REST (esqueleto completo según sección 7.2, sin probar contra backend)
   │  └─ mock/
   │     ├─ rng.ts                 0    mulberry32 del prototipo; dos flujos independientes
   │     ├─ maestros.ts            0    proyectos, personas, grupos, catálogo, dotaciones
   │     ├─ generarIngresos.ts     0    port línea a línea del generador del prototipo (misma semilla, mismo orden de llamadas)
   │     ├─ generarLogistica.ts    0    tallas, solicitudes iniciales, stock inicial (segundo flujo de azar)
   │     ├─ store.ts               0    estado mutable en memoria: hechos base + recálculo de derivados en cada lectura
   │     ├─ mockApi.ts             0    implementa IngresosApi sobre el store usando las funciones de domain/
   │     └─ __tests__/             0    números de referencia y cobertura de estados (sección 11)
   │
   ├─ components/                       piezas de UI compartidas, sin datos propios
   │  ├─ Panel.tsx                 0    .panel con encabezado (título, bajada) y cuerpo
   │  ├─ Chip.tsx                  0    .chip ok/warn/crit/neutral
   │  ├─ EstadoIngreso.tsx         0    píldora de estado con color de la rampa (statePill)
   │  ├─ SemaforoIngreso.tsx       0    chip "2 vencidas" / "Por vencer" / "Al día" / "Completo" / "Cancelado" (semChip)
   │  ├─ MarcaTarea.tsx            0    celda .mk con su tooltip (función mark del prototipo)
   │  ├─ BarraAvance.tsx           0    .avance
   │  ├─ Campo.tsx                 0    .field con label + select o input
   │  ├─ Boton.tsx                 0    .btn, variantes sm, link y primario
   │  ├─ Drawer.tsx                0    panel lateral con scrim, Escape, foco y animación
   │  ├─ Tooltip.tsx               0    proveedor único que escucha [data-tip] en document, igual que el prototipo
   │  ├─ Toast.tsx                 0    proveedor + useToast()
   │  ├─ Vacio.tsx                 0    .empty
   │  ├─ EstadoCarga.tsx           0    cargando / error con reintento para consultas
   │  ├─ copiar.ts                 0    copiar al portapapeles con respaldo (del prototipo)
   │  └─ logistica/
   │     ├─ EstadoSolicitud.tsx    0    etiqueta de etapa de la solicitud
   │     ├─ PasosSolicitud.tsx     0    las 5 etapas en línea (reutiliza .steps)
   │     ├─ PlazoSolicitud.tsx     0    "Quedan 3 días hábiles" con color de semáforo y fecha límite
   │     ├─ MarcaFaltaStock.tsx    0    marca "Falta stock"
   │     └─ logistica.module.css   0
   │
   └─ features/
      ├─ jefatura/
      │  ├─ JefaturaLayout.tsx     0    pestañas, barra de filtros, línea de filtros activos, <Outlet/>, monta la ficha si hay ?tecnico=
      │  ├─ FiltrosJefatura.tsx    0    los cinco filtros y "Limpiar filtros"
      │  ├─ useFiltrosJefatura.ts  0    lee y escribe FiltrosJefatura en los parámetros de la URL
      │  ├─ useIngresosFiltrados.ts 0   ingresos + contexto + filtros → { todos, filtrados, sinFiltroEstado }
      │  ├─ resumen/
      │  │  ├─ ResumenPage.tsx     A    compone la pestaña
      │  │  ├─ Kpis.tsx            A
      │  │  ├─ BarraEstados.tsx    A    barra apilada + leyenda clicable
      │  │  ├─ GraficoDias.tsx     A    SVG de días hábiles a operativo por grupo
      │  │  ├─ CumplimientoAreas.tsx A
      │  │  ├─ ReglasFlujo.tsx     A
      │  │  ├─ PendientesResponsable.tsx A  tabla + "Copiar recordatorio"
      │  │  └─ resumen.module.css  A    solo si hace falta algo que no esté en prototipo.css
      │  ├─ seguimiento/
      │  │  ├─ SeguimientoPage.tsx B
      │  │  ├─ MatrizTareas.tsx    B    tabla técnico × tareas con encabezados fijos
      │  │  ├─ LeyendaMarcas.tsx   B
      │  │  └─ seguimiento.module.css B
      │  ├─ grupos/
      │  │  ├─ GruposPage.tsx      B
      │  │  ├─ TablaGrupos.tsx     B
      │  │  └─ CalorVencidas.tsx   B    tabla grupo × área
      │  └─ ficha/
      │     ├─ FichaTecnico.tsx    B    contenido del panel lateral
      │     ├─ Recorrido.tsx       B    los seis pasos del ingreso
      │     └─ ChecklistAreas.tsx  B
      ├─ logistica/
      │  ├─ LogisticaLayout.tsx    0    pestañas Bandeja / Catastro y <Outlet/>
      │  ├─ bandeja/
      │  │  ├─ BandejaPage.tsx     C
      │  │  ├─ FiltrosBandeja.tsx  C
      │  │  ├─ FilaSolicitud.tsx   C
      │  │  └─ bandeja.module.css  C
      │  ├─ solicitud/
      │  │  ├─ SolicitudPage.tsx   C    detalle; prop modo = "gestion" | "lectura"
      │  │  ├─ EncabezadoSolicitud.tsx C
      │  │  ├─ AccionPrincipal.tsx C    el único botón grande según el estado
      │  │  ├─ QuePreparar.tsx     C    consolidado por ítem y talla
      │  │  ├─ LineasPorTecnico.tsx C
      │  │  ├─ DialogoFaltante.tsx C
      │  │  ├─ Historial.tsx       C
      │  │  └─ solicitud.module.css C
      │  └─ catastro/
      │     ├─ CatastroPage.tsx    D
      │     ├─ TablaCatastro.tsx   D
      │     ├─ DetalleSku.tsx      D    quién lo necesita + ajuste de stock
      │     ├─ listaCompra.ts      D    texto para "Copiar lista de compra"
      │     └─ catastro.module.css D
      └─ avisos/
         ├─ BloqueLogistica.tsx    D    panel "Solicitudes a Logística" del Resumen
         ├─ IndicadorAvisos.tsx    D    contador en la barra superior con lista desplegable
         ├─ ListaAvisos.tsx        D
         ├─ LogisticaDelTecnico.tsx D   sección de la ficha del técnico
         ├─ useAvisosVistos.ts     D    avisos ya vistos, en localStorage
         └─ avisos.module.css      D
```

Los archivos de página y de integración marcados A, B, C o D los **crea el paquete 0 como esqueleto** (componente que compila y muestra el título) con la firma definida en la sección 10.2. Después pasan a su dueño.

---

## 4. Modelo de dominio

El detalle está en `src/domain/types.ts`. Resumen:

```mermaid
erDiagram
    PROYECTO ||--o{ INGRESO : tiene
    GRUPO ||--o{ INGRESO : agrupa
    INGRESO ||--|| TECNICO : "es de"
    INGRESO ||--|{ TAREA_INGRESO : "15 tareas"
    TAREA_DEF ||--o{ TAREA_INGRESO : define
    SOLICITUD }o--|| PROYECTO : "la pide"
    SOLICITUD }o--|| GRUPO : "para"
    SOLICITUD ||--|{ LINEA : "una por técnico"
    LINEA }o--|| INGRESO : "atiende a"
    LINEA ||--|| TAREA_INGRESO : "cierra al entregarse"
    LINEA ||--|{ ITEM_SOLICITUD : contiene
    ITEM_SOLICITUD }o--|| ITEM_CATALOGO : "ítem + talla = SKU"
    STOCK }o--|| ITEM_CATALOGO : "por SKU"
    SOLICITUD ||--o{ EVENTO : bitácora
```

- **Ingreso** es la raíz: técnico, proyecto, grupo, Día D, pre-aviso y sus 15 tareas. Equivale al objeto `tech` del prototipo.
- **TareaIngreso** guarda dos hechos (`plazo`, `cerradaEl`) y tres derivados a la fecha de corte (`estado`, `atraso`, `bloqueadaPor`).
- **Solicitud** no es un dato aparte: se genera desde los ingresos. Cada tarea de Logística de cada técnico (`epp`, `herr`, `suite`) es una **línea** de una solicitud. Entregar la línea cierra la tarea. Por eso la matriz de jefatura y la bandeja de bodega nunca se contradicen.
- **Aviso** y **ResumenLogistica** se derivan del estado vigente; no se almacenan.

### 4.1 Reglas heredadas del prototipo (no cambiar)

Definición de tareas (`TAREAS` en `constantes.ts`):

| id | Área | Nombre | Corto | Offset | Depende de | Curso |
|---|---|---|---|---|---|---|
| contrato | RRHH | Firma de contrato | Contrato | −3 | | |
| asig | Proyectos | Confirma asignación y Día D | Asignación | −3 | | |
| agenda | Capacitación | Agenda de cursos | Agenda | −3 | | |
| achs | Capacitación | Curso ACHS | ACHS | +1 | | sí |
| caemOn | Capacitación | CAEM online | CAEM on. | +2 | | sí |
| facil | Capacitación | Inducción Fácil | Fácil | +3 | | sí |
| caemPr | Capacitación | CAEM práctico | CAEM pr. | +4 | epp, caemOn | sí |
| epp | Logística | EPP por talla | EPP | −1 | | |
| suite | Logística | Cuenta Suite | Suite | 0 | cuenta | |
| herr | Logística | Entrega de herramientas | Herram. | +5 | caemPr | |
| cuenta | TI | Cuenta y correo | Cuenta | −1 | contrato | |
| cel | TI | Entrega de celular | Celular | +5 | caemPr | |
| reserva | Flota | Reserva de camioneta | Reserva | +2 | | |
| entrega | Flota | Entrega de camioneta | Entrega | +5 | caemPr, reserva | |
| acred | Acreditación | Acreditación ante mandante | Acredit. | +5 | | |

Estado de una tarea a la fecha de corte `hoy` (evaluar en este orden):

1. Ingreso cancelado → `anulada`.
2. Cerrada: `atraso = max(0, díasHábiles(plazo, cerradaEl))`; `tarde` si atraso > 0, si no `ok`.
3. Alguna dependencia sin cerrar → `bloqueada`; `atraso = díasHábiles(plazo, hoy)` si hoy > plazo, si no 0.
4. hoy > plazo → `vencida`; `atraso = díasHábiles(plazo, hoy)`.
5. `díasHábiles(hoy, plazo) ≤ 1` → `porvencer`.
6. En otro caso → `pendiente`.

Estado del ingreso: cancelado → `cancelado`; sin contrato cerrado → `preaviso`; hoy < Día D → `preparacion` si hay alguna otra tarea cerrada, si no `contratado`; sin CAEM práctico cerrado → `induccion`; todas cerradas → `operativo`; si no → `equipamiento`.

Semáforo del ingreso: `null` si operativo o cancelado; `crit` si hay vencidas; `warn` si hay por vencer; si no `ok`.

Cumplimiento por área (`statsArea`): solo cuentan tareas con `plazo ≤ hoy`, no anuladas y **no bloqueadas** (el atraso de una bloqueada es de otra área). Niveles: ≥ 90 % `ok` "Cumple", ≥ 75 % `warn` "En riesgo", menor `crit` "No cumple", sin datos `neutral` "Sin datos".

Días hábiles: `diasHabiles(a, b)` cuenta de `a` hacia `b` saltando sábados y domingos, con signo; `sumarHabiles(fecha, n)` avanza o retrocede. El prototipo no descuenta feriados; `fechas.ts` acepta una lista de feriados (vacía en el mock) para cuando el backend la entregue.

Formatos: fecha corta `12 nov`; relativo `D`, `D+5`, `D−3` (signo menos tipográfico U+2212, como el prototipo); decimales con coma (`7,8`).

### 4.2 Ajustes al modelo del prototipo

| # | Ajuste | Motivo |
|---|---|---|
| 1 | Fechas como texto `YYYY-MM-DD` (`ISODate`) en vez de `Date` | Viajan por JSON sin problemas de zona horaria. `fechas.ts` opera sobre el texto |
| 2 | La fecha de corte viene en `Contexto.hoy` | El prototipo la tiene fija en el código. El mock la mantiene en 2026-11-12 para reproducir los mismos números |
| 3 | Áreas, proyectos, grupos y personas con `id` propio | El prototipo usa el nombre como clave; con backend se necesitan identificadores estables. Los nombres visibles no cambian |
| 4 | `Proyecto.jefaturaId` y `Proyecto.bodegaResponsableId` | Bodega necesita saber quién pide y quién atiende por defecto. La regla del prototipo (Camila Vera para Hogar Sur, Jorge Muñoz para el resto) pasa a ser dato |
| 5 | `Tecnico.tallas` (calzado y ropa) | Sin tallas no se puede pedir EPP |
| 6 | Catálogo de ítems y plantillas de dotación por cargo y proyecto | Definen qué se pide en cada solicitud |
| 7 | Stock por SKU (ítem + talla) | Base del catastro |
| 8 | `TareaDef.solicitudTipo` y `TareaIngreso.solicitudId / lineaId` | Enlace explícito entre la tarea que ve la jefatura y la línea que gestiona bodega |
| 9 | La tarea guarda `cerradaEl` real, no la fecha simulada futura | El prototipo precalcula cuándo se cerrará cada tarea. Aquí las tareas abiertas quedan abiertas hasta que alguien las cierre; el estado a la fecha de corte resulta idéntico |
| 10 | Bitácora `EventoSolicitud` | Historial de la solicitud y "últimos movimientos" para la jefatura |

El responsable de las tareas del área Proyectos sigue siendo la persona genérica "Jefatura de proyecto" (`Persona.generica = true`), para conservar los textos del prototipo (tabla de pendientes y saludo "Hola equipo" del recordatorio). El nombre real del jefe de proyecto solo aparece como solicitante en Logística.

### 4.3 Datos de ejemplo

**Ingresos**: `generarIngresos.ts` es un port línea a línea del generador del prototipo: misma semilla (`20261112`), mismo generador `mulberry32` y **mismo orden de llamadas al azar** (por técnico: proyecto, cargo, días de pre-aviso; luego por cada tarea en `SIM_ORDER`: una llamada para decidir si va a tiempo y una segunda solo cuando corresponde). Cualquier llamada extra desplaza toda la secuencia y cambia los números aprobados.

**Todo dato nuevo** (tallas, estado inicial de solicitudes, stock) usa un **segundo flujo de azar** con semilla `20261113`, para no tocar la secuencia anterior.

Maestros nuevos (de ejemplo, a validar con las áreas):

| Proyecto | Jefatura (solicitante) | Bodega |
|---|---|---|
| FTTH Región Norte | Carolina Méndez | Jorge Muñoz |
| Mantención HFC Centro | Rodrigo Salazar | Jorge Muñoz |
| Instalaciones Hogar Sur | Patricia Olguín | Camila Vera |

Catálogo y dotación:

| Tipo | Ítem | Talla | Cant. | Aplica a |
|---|---|---|---|---|
| EPP | Casco de seguridad | única | 1 | todos |
| EPP | Zapatos de seguridad | calzado 38–45 | 1 par | todos |
| EPP | Chaleco reflectante | ropa S–XL | 1 | todos |
| EPP | Ropa de trabajo (conjunto) | ropa S–XL | 2 | todos |
| EPP | Guantes de trabajo | única | 2 pares | todos |
| EPP | Lentes de seguridad | única | 1 | todos |
| EPP | Arnés de seguridad con cabo de vida | única | 1 | instalador, mantención |
| Herramientas | Set de herramientas manuales | única | 1 | todos |
| Herramientas | Escalera telescópica | única | 1 | instalador, mantención |
| Herramientas | Medidor de potencia óptica | única | 1 | instalador, fusionador |
| Herramientas | Medidor de señal HFC | única | 1 | mantención |
| Herramientas | Fusionadora de fibra | única | 1 | fusionador |
| Herramientas | Cortadora de precisión | única | 1 | fusionador |
| Herramientas | Localizador visual de fallas | única | 1 | proyecto FTTH Región Norte |
| Suite | Cuenta Suite | única | 1 | todos (no controla stock) |

**Estado inicial de las solicitudes** (derivado de las tareas ya generadas, para que ambas vistas partan coherentes). Una línea está entregada si su tarea tiene `cerradaEl`. Por solicitud:

| Situación de sus líneas activas | Estado inicial |
|---|---|
| Todas entregadas | `entregada`; responsable = bodega del proyecto |
| Algunas entregadas | `lista` (entrega parcial); ítems restantes `reservado` |
| Ninguna, todas bloqueadas por otra área y sin nada que preparar (Suite) | `nueva`, en espera |
| Ninguna, faltan 3 o más días hábiles | `nueva` |
| Ninguna, faltan 1 o 2 días | `tomada` o `en_preparacion` (azar 2) |
| Ninguna, plazo vencido | `en_preparacion` con al menos un ítem `faltante`; una de ellas se deja `nueva` para mostrar el aviso de "sin tomar" |

**Stock inicial**: por SKU, `enBodega = necesario + (0 a 4)`; a uno de cada cuatro SKU se le deja `enBodega = necesario − (1 o 2)` para que el catastro muestre compras pendientes, y a la mitad de esos se les asigna `enCompra` de 1 o 2.

El mock debe garantizar (y probar) que existe al menos una solicitud en cada estado abierto, al menos dos con falta de stock, al menos una atrasada sin tomar y al menos tres SKU con faltante.

Las mutaciones del mock viven en memoria y se pierden al recargar la página.

---

## 5. Solicitudes de Logística

### 5.1 Cómo se generan

Una solicitud por cada combinación **(grupo de ingreso, proyecto, tipo)**. Tipos: `epp`, `herramientas`, `suite`. Cada técnico no cancelado del grupo y proyecto aporta una línea con los ítems de su dotación, ya resueltos a su talla.

- Un solo técnico → `unitaria`. Varios → `grupal`.
- `solicitanteId` = jefatura del proyecto. `creadaEl` = pre-aviso más temprano de sus técnicos.
- Si un ingreso se cancela, su línea pasa a `anulada` y sus reservas se liberan. Si todas quedan anuladas, la solicitud queda `anulada`.
- Folio correlativo `SOL-0001…` en orden de creación.

Con los datos de ejemplo resultan 54 solicitudes (18 combinaciones × 3 tipos), 22 abiertas (6 de EPP, 8 de Suite, 8 de herramientas) y 18 unitarias.

Se agrupa por proyecto, y no solo por grupo, porque el solicitante y la bodega que atiende dependen del proyecto.

### 5.2 Plazo y tiempo restante

| Tipo | Tarea | Plazo | Entrega habilitada cuando |
|---|---|---|---|
| EPP | epp | D−1 | siempre |
| Herramientas | herr | D+5 | CAEM práctico cerrado (se puede preparar antes) |
| Suite | suite | D | TI cerró "Cuenta y correo" |

`plazo.fecha = sumarHabiles(diaD, offset)`. `plazo.diasRestantes = diasHabiles(hoy, plazo.fecha)`.

Una línea queda **bloqueada** (`bloqueadaPor` no vacío) mientras las dependencias de su tarea no estén cerradas para ese técnico. Bloqueada significa que no se puede entregar; sí se puede preparar.

`enEspera` = todas las líneas sin entregar están bloqueadas y además `lista` (no queda nada que bodega pueda hacer). A la cuenta Suite le ocurre desde que nace, porque su único ítem no controla stock y se considera reservado.

Semáforo y texto de la solicitud:

| Condición (evaluar en orden) | Semáforo | Texto |
|---|---|---|
| Entregada | `null` | "Entregada 11 nov" |
| Anulada | `null` | "Anulada" |
| En espera | `null` | "En espera de TI" / "En espera de Capacitación" |
| diasRestantes < 0 | `crit` | "Atrasada 2 días" |
| diasRestantes = 0 | `warn` | "Vence hoy" |
| diasRestantes = 1 | `warn` | "Vence mañana" |
| En otro caso | `ok` | "Quedan 4 días hábiles" |

Es la misma regla del prototipo para las tareas (por vencer = hoy o mañana), de modo que la celda de la matriz y la fila de la bandeja siempre coinciden.

### 5.3 Máquina de estados

```mermaid
stateDiagram-v2
    [*] --> nueva: el sistema la crea al pre-aviso
    nueva --> tomada: Tomar (queda a nombre de quien la toma)
    tomada --> nueva: Liberar
    tomada --> en_preparacion: Empezar a preparar
    en_preparacion --> nueva: Liberar (sin entregas)
    en_preparacion --> lista: Marcar lista (todo reservado)
    lista --> en_preparacion: Volver a preparación / se marca un faltante
    en_preparacion --> entregada: se entrega la última línea
    lista --> entregada: se entrega la última línea
    nueva --> anulada: todos los técnicos cancelan
    tomada --> anulada
    en_preparacion --> anulada
    lista --> anulada
    entregada --> [*]
    anulada --> [*]
```

| Acción | Desde | Hacia | Condición | Efecto |
|---|---|---|---|---|
| Tomar | nueva | tomada | nadie la tiene | `responsableId`, `tomadaEl` |
| Liberar | tomada, en_preparacion | nueva | ninguna línea entregada | quita responsable; ítems `reservado` vuelven a `pendiente` |
| Empezar a preparar | tomada | en_preparacion | | También ocurre sola al reservar o marcar faltante el primer ítem |
| Reservar ítem | tomada, en_preparacion | | `disponible ≥ cantidad` | ítem `reservado`; suma a comprometido |
| Marcar faltante | tomada, en_preparacion, lista | (lista → en_preparacion) | | ítem `faltante` con nota; activa `faltaStock` |
| Resolver faltante | cualquiera abierta | | | ítem vuelve a `pendiente` o pasa a `reservado` |
| Marcar lista | en_preparacion | lista | todos los ítems de líneas activas `reservado` | |
| Entregar línea(s) | en_preparacion, lista | (entregada si es la última) | línea `lista` y sin bloqueo | ítems `entregado`; descuenta `enBodega`; cierra la tarea del ingreso con fecha de hoy |

Estado de la **línea**: `pendiente` → `lista` (todos sus ítems reservados) → `entregada`. Se entrega por línea para permitir entregas parciales: si faltan zapatos 42 para un técnico, los otros cuatro reciben lo suyo.

**Falta stock / requiere compra** es una marca transversal, no una etapa: `faltaStock = existe algún ítem en "faltante"`. La solicitud conserva su etapa.

`accionesDisponibles` llega calculado en `SolicitudDetalle`; la interfaz muestra solo esas acciones.

Nombres visibles:

| Estado | Etiqueta | Acción principal que se ofrece |
|---|---|---|
| nueva | Nueva | Tomar solicitud |
| tomada | Tomada | Empezar a preparar |
| en_preparacion | En preparación | Marcar lista para entrega |
| lista | Lista para entrega | Entregar (o "Crear cuentas" en Suite) |
| entregada | Entregada | |
| anulada | Anulada | |

### 5.4 Catastro

Por SKU, considerando solicitudes abiertas dentro del filtro:

```
necesario    = unidades pedidas y aún no entregadas
comprometido = parte de lo necesario ya apartada (ítems "reservado")
enBodega     = unidades físicas, incluidas las apartadas
disponible   = enBodega − comprometido
faltante     = max(0, necesario − enBodega)
aComprar     = max(0, faltante − enCompra)
```

Nivel de la fila: `crit` si `aComprar > 0`; `warn` si `faltante > 0` pero cubierto por compras en curso, o si bodega declaró faltante; `ok` en otro caso. Los ítems sin control de stock (cuenta Suite) no aparecen.

---

## 6. Cómo se entera la jefatura

Tres mecanismos, todos derivados del mismo estado:

1. **Las tareas de Logística en sus vistas ya reflejan a bodega.** Entregar una línea cierra la tarea `epp`, `herr` o `suite` del técnico; la matriz, los KPI y el cumplimiento por área cambian solos.
2. **Avisos** (`listAvisos`): condiciones vigentes que piden atención. Se calculan, no se guardan; desaparecen cuando la condición se resuelve.
3. **Últimos movimientos** (`listActividadLogistica`): bitácora de lo que hizo bodega ("Jorge Muñoz tomó SOL-0041").

Reglas de aviso (`domain/avisos.ts`). Por solicitud abierta se emite como máximo un aviso de plazo (el primero que aplique), más los independientes:

| Tipo | Condición | Nivel | Título de ejemplo |
|---|---|---|---|
| `solicitud_atrasada` (plazo) | no en espera y `diasRestantes < 0` | crit | "EPP atrasado 2 días" (agrega "y sin tomar" si está nueva) |
| `solicitud_sin_tomar` (plazo) | `nueva`, no en espera, y lleva 2 o más días hábiles en bandeja o faltan 2 o menos para el plazo | warn | "Herramientas sin tomar a 2 días del plazo" |
| `solicitud_por_vencer` (plazo) | ya tomada y `diasRestantes ≤ 1` | warn | "EPP vence mañana" |
| `falta_stock` (independiente) | `faltaStock` | crit si `diasRestantes ≤ 2`, si no warn | "Falta stock: zapatos de seguridad 42 (2)" |
| `epp_en_riesgo_caem` (independiente) | EPP con líneas sin entregar cuyo CAEM práctico vence en 1 día hábil o menos | crit | "2 técnicos sin EPP para el CAEM práctico del 20 nov" |

Orden: primero `crit`, luego por plazo más cercano. Umbrales en `constantes.ts` (`UMBRAL_POR_VENCER = 1`, `UMBRAL_SIN_TOMAR_DIAS = 2`, `UMBRAL_FALTA_STOCK_CRITICO = 2`).

Dónde se muestran en la vista de jefatura:

- **Barra superior** (todas las pestañas): `IndicadorAvisos`, texto "Avisos de Logística" con contador; al abrir, lista de avisos con enlace a la solicitud. Los ya vistos se recuerdan en `localStorage` y dejan de contar como nuevos.
- **Resumen**: panel "Solicitudes a Logística", ubicado entre la fila de cumplimiento y "Pendientes por responsable". Contiene cuatro indicadores (Sin tomar, Atrasadas, Con falta de stock, Abiertas) en una franja como la de KPI pero más baja, la tabla de avisos (Aviso, Solicitud, Proyecto y grupo, Plazo, Etapa, "Ver solicitud") y los cinco últimos movimientos. Respeta los filtros de proyecto y grupo.
- **Ficha del técnico**: sección "Logística" con sus tres líneas (EPP, Suite, herramientas): etapa de la solicitud, quién la tomó, faltantes.
- "Ver solicitud" abre `/jefatura/solicitudes/:id`: el mismo detalle de bodega en modo lectura.

Con backend real, estos mismos avisos son la fuente de las notificaciones por correo o Teams del TO-BE; el frontend no cambia.

---

## 7. Capa de servicios

### 7.1 Interfaz

`src/services/api.ts` define `IngresosApi`, sus tipos de entrada y `ApiError`. Resumen:

| Método | Devuelve | Uso |
|---|---|---|
| `getContexto()` | `Contexto` | Maestros y fecha de corte, una vez |
| `listIngresos(filtro?)` | `Ingreso[]` | Toda la vista de jefatura |
| `getIngreso(id)` | `Ingreso` | Ficha del técnico |
| `listSolicitudes(filtro?)` | `Solicitud[]` | Bandeja; líneas de un técnico |
| `getSolicitud(id)` | `SolicitudDetalle` | Detalle con historial y acciones |
| `tomarSolicitud(id, actor)` | `SolicitudDetalle` | |
| `liberarSolicitud(id, actor)` | `SolicitudDetalle` | |
| `cambiarEstadoSolicitud(id, input)` | `SolicitudDetalle` | Empezar a preparar, marcar lista, volver |
| `actualizarItems(id, input)` | `SolicitudDetalle` | Reservar, marcar faltante, deshacer |
| `entregarLineas(id, input)` | `SolicitudDetalle` | Entrega parcial o total |
| `comentarSolicitud(id, input)` | `SolicitudDetalle` | |
| `getCatastro(filtro?)` | `Catastro` | |
| `ajustarStock(skuId, input)` | `Stock` | Conteo y compras en curso |
| `getResumenLogistica(filtro?)` | `ResumenLogistica` | Bloque de jefatura |
| `listAvisos(filtro?)` | `Aviso[]` | |
| `listActividadLogistica(filtro?)` | `EventoSolicitud[]` | |

Reparto de responsabilidades: el servicio entrega los **estados derivados** (estado de tarea, semáforos, plazos, avisos, catastro). El cliente calcula las **agregaciones que dependen de los filtros de pantalla** (KPI, cumplimiento por área, reglas de flujo, gráfico) con funciones puras de `domain/metricas.ts` sobre la lista de ingresos. Las mismas funciones de `domain/` las usa el mock para derivar, así que sirven de especificación ejecutable para el backend.

### 7.2 Endpoints REST equivalentes

Base `/api/v1`. JSON. Fechas `YYYY-MM-DD`. Los filtros viajan como parámetros de consulta con el mismo nombre que en los tipos `Filtro*`; las listas, separadas por coma. Error: código HTTP + `{ "codigo": ApiErrorCodigo, "mensaje": string, "detalle"?: object }`. Con autenticación, `personaId` sale del token y se omite del cuerpo.

| Método TS | HTTP | Ruta | Cuerpo | Respuesta | Errores |
|---|---|---|---|---|---|
| getContexto | GET | `/contexto` | | `Contexto` | |
| listIngresos | GET | `/ingresos?proyectoId&grupoId&estado` | | `Ingreso[]` | |
| getIngreso | GET | `/ingresos/:id` | | `Ingreso` | 404 |
| listSolicitudes | GET | `/logistica/solicitudes?estados&soloAbiertas&tipo&proyectoId&grupoId&responsableId&ingresoId&soloConFaltaStock&soloAtrasadas&q` | | `Solicitud[]` | |
| getSolicitud | GET | `/logistica/solicitudes/:id` | | `SolicitudDetalle` | 404 |
| tomarSolicitud | POST | `/logistica/solicitudes/:id/tomar` | `{ personaId }` | `SolicitudDetalle` | 409 conflicto |
| liberarSolicitud | POST | `/logistica/solicitudes/:id/liberar` | `{ personaId }` | `SolicitudDetalle` | 409 transicion_invalida |
| cambiarEstadoSolicitud | POST | `/logistica/solicitudes/:id/estado` | `{ personaId, estado, nota? }` | `SolicitudDetalle` | 409 transicion_invalida |
| actualizarItems | PATCH | `/logistica/solicitudes/:id/items` | `{ personaId, itemIds, estado, nota? }` | `SolicitudDetalle` | 409 stock_insuficiente, 422 validacion |
| entregarLineas | POST | `/logistica/solicitudes/:id/entregas` | `{ personaId, lineaIds, fecha? }` | `SolicitudDetalle` | 409 linea_bloqueada, transicion_invalida |
| comentarSolicitud | POST | `/logistica/solicitudes/:id/comentarios` | `{ personaId, texto }` | `SolicitudDetalle` | 422 |
| getCatastro | GET | `/logistica/catastro?categoria&proyectoId&grupoId&plazoHasta&soloConFaltante` | | `Catastro` | |
| ajustarStock | PATCH | `/logistica/stock/:skuId` | `{ personaId, enBodega?, enCompra?, nota? }` | `Stock` | 404, 422 |
| getResumenLogistica | GET | `/logistica/resumen?proyectoId&grupoId` | | `ResumenLogistica` | |
| listAvisos | GET | `/avisos?proyectoId&grupoId&tipos` | | `Aviso[]` | |
| listActividadLogistica | GET | `/logistica/actividad?proyectoId&grupoId&limite` | | `EventoSolicitud[]` | |

Códigos HTTP: 404 `no_encontrado`; 409 `conflicto`, `transicion_invalida`, `linea_bloqueada`, `stock_insuficiente`; 422 `validacion`. Un fallo de red se traduce a `ApiError("red", …)`.

### 7.3 Hooks de datos (`services/queries.ts`)

Las páginas no llaman a `useApi()` directamente; usan estos hooks.

| Hook | Clave |
|---|---|
| `useContexto()` | `["contexto"]` (sin caducidad) |
| `useIngresos()` | `["ingresos"]` |
| `useIngreso(id)` | `["ingresos", id]` |
| `useSolicitudes(filtro)` | `["solicitudes", filtro]` |
| `useSolicitud(id)` | `["solicitud", id]` |
| `useCatastro(filtro)` | `["catastro", filtro]` |
| `useResumenLogistica(filtro)` | `["logistica-resumen", filtro]` |
| `useAvisos(filtro)` | `["avisos", filtro]` |
| `useActividadLogistica(filtro)` | `["logistica-actividad", filtro]` |

Mutaciones: `useTomarSolicitud`, `useLiberarSolicitud`, `useCambiarEstadoSolicitud`, `useActualizarItems`, `useEntregarLineas`, `useComentarSolicitud`, `useAjustarStock`. Cada una agrega el `personaId` de la sesión, escribe la respuesta en `["solicitud", id]` e **invalida** `ingresos`, `solicitudes`, `catastro`, `logistica-resumen`, `avisos` y `logistica-actividad`. Esa invalidación es lo que mantiene sincronizadas ambas vistas.

Con backend real se agrega `refetchInterval` de 60 s a avisos y resumen para que la jefatura se entere sin recargar.

---

## 8. Sesión y selector de vista

Sin autenticación en esta etapa. `SesionContext` guarda `{ rol, personaId }` en `localStorage` (`traza.sesion`).

En la barra superior, a la derecha de la marca:

- **Vista**: control de dos opciones, "Jefatura de proyecto" y "Logística / Bodega". Cambia el rol y navega a la portada de esa vista.
- **Operando como** (solo en Logística): lista con las personas del área Logística (Jorge Muñoz, Camila Vera). Es quien queda registrado al tomar o entregar.

El rol sigue a la ruta: entrar a `/logistica/*` fija rol `logistica`; entrar a `/jefatura/*` fija `jefatura`. La bajada de la marca cambia: "Jefatura de proyecto · Seguimiento de incorporación" o "Logística · Solicitudes de bodega".

---

## 9. Rutas

| Ruta | Página | Notas |
|---|---|---|
| `/` | redirige a la portada del rol guardado | por defecto `/jefatura/resumen` |
| `/jefatura` | redirige a `/jefatura/resumen` | |
| `/jefatura/resumen` | `ResumenPage` | |
| `/jefatura/seguimiento` | `SeguimientoPage` | |
| `/jefatura/grupos` | `GruposPage` | |
| `/jefatura/solicitudes/:id` | `SolicitudPage` con `modo="lectura"` | desde los avisos |
| `/logistica` | redirige a `/logistica/bandeja` | |
| `/logistica/bandeja` | `BandejaPage` | |
| `/logistica/solicitudes/:id` | `SolicitudPage` con `modo="gestion"` | |
| `/logistica/catastro` | `CatastroPage` | |
| `*` | `NoEncontrado` | |

Parámetros de consulta de `/jefatura/*`, que se conservan al cambiar de pestaña: `proyecto`, `grupo`, `estado`, `area`, `q` (los cinco filtros), `tecnico` (abre la ficha lateral) y, solo en seguimiento, `orden` (`riesgo` por defecto, `dia`, `nombre`, `avance`) y `agrupar` (`1` por defecto, `0`).

Donde el prototipo hace `setFilter(...)` y cambia el hash, aquí se navega a `/jefatura/seguimiento` con el filtro puesto y los demás intactos.

Parámetros de `/logistica/bandeja`: `ver` (`por-tomar` por defecto, `mias`, `en-curso`, `entregadas`, `todas`), `tipo`, `proyecto`, `q`. De `/logistica/catastro`: `categoria`, `proyecto`, `plazo` (`5`, `10`, `todo`), `faltante` (`1`).

---

## 10. Plan de trabajo

Cinco paquetes. El 0 va primero y solo; A, B, C y D van en paralelo después.

```mermaid
flowchart LR
    P0[0 · Base compartida] --> A[A · Jefatura: Resumen]
    P0 --> B[B · Jefatura: Seguimiento, Grupos y ficha]
    P0 --> C[C · Logística: bandeja y detalle]
    P0 --> D[D · Logística: catastro + avisos a jefatura]
```

### 10.1 Reglas para no pisarse

1. Cada archivo tiene un solo dueño (columna "Paq." de la sección 3). Nadie edita archivos ajenos.
2. Tras el paquete 0 quedan **congelados**: `domain/**`, `services/**`, `styles/**`, `components/**`, `app/**`, `JefaturaLayout`, `FiltrosJefatura`, `useFiltrosJefatura`, `useIngresosFiltrados`, `LogisticaLayout`, `package.json` y la configuración.
3. Si un paquete necesita algo de un archivo congelado (un tipo, una clase, una función), no lo edita: lo resuelve dentro de sus propios archivos y lo informa en su reporte final para que el coordinador lo integre.
4. Estilos nuevos solo en el CSS Module del propio paquete, usando variables de `tokens.css`. Ningún color literal fuera de `tokens.css`.
5. Nadie agrega dependencias. Nadie crea rutas: ya están todas en `app/rutas.tsx`.
6. Los puntos de integración entre paquetes son los esqueletos de 10.2. Sus firmas no cambian.
7. Cada paquete termina con `npm run typecheck`, `npm test` y `npm run build` sin errores.

### 10.2 Esqueletos que crea el paquete 0

Cada uno compila y muestra un texto provisional. Su dueño lo reemplaza.

| Archivo | Firma | Dueño | Quién lo usa |
|---|---|---|---|
| `features/jefatura/resumen/ResumenPage.tsx` | `export default function ResumenPage()` | A | rutas |
| `features/jefatura/seguimiento/SeguimientoPage.tsx` | `export default function SeguimientoPage()` | B | rutas |
| `features/jefatura/grupos/GruposPage.tsx` | `export default function GruposPage()` | B | rutas |
| `features/jefatura/ficha/FichaTecnico.tsx` | `export function FichaTecnico(p: { ingresoId: IngresoId; onCerrar: () => void })` | B | `JefaturaLayout`, dentro de `<Drawer>` cuando existe `?tecnico=` |
| `features/logistica/bandeja/BandejaPage.tsx` | `export default function BandejaPage()` | C | rutas |
| `features/logistica/solicitud/SolicitudPage.tsx` | `export default function SolicitudPage(p: { modo: "gestion" \| "lectura" })` | C | rutas (dos) |
| `features/logistica/catastro/CatastroPage.tsx` | `export default function CatastroPage()` | D | rutas |
| `features/avisos/BloqueLogistica.tsx` | `export function BloqueLogistica(p: { proyectoId?: ProyectoId; grupoId?: GrupoId })` | D | `ResumenPage` (A) |
| `features/avisos/IndicadorAvisos.tsx` | `export function IndicadorAvisos()` | D | `AppShell`, solo con rol jefatura |
| `features/avisos/LogisticaDelTecnico.tsx` | `export function LogisticaDelTecnico(p: { ingreso: Ingreso })` | D | `FichaTecnico` (B) |

### 10.3 Paquete 0 — Base compartida

**Posee**: todo lo marcado con 0 en la sección 3, más los esqueletos de 10.2.

**Depende de**: nada. `types.ts` y `api.ts` ya están escritos; puede ajustarlos si al implementar aparece una inconsistencia, y debe dejar constancia del cambio.

**Trabajo**:
1. Scaffold Vite + React 18 + TS, alias `@`, scripts, fuentes locales.
2. `tokens.css`, `base.css` y `prototipo.css` copiando el CSS del prototipo sin renombrar clases ni cambiar valores.
3. `domain/`: fechas, reglas, filtros, métricas, solicitudes, catastro y avisos, con pruebas.
4. Mock completo (sección 4.3) y `mockApi` implementando todo `IngresosApi`, incluidas las mutaciones y sus errores.
5. `httpApi.ts` según la tabla 7.2.
6. `queries.ts`, `ApiProvider`, `SesionContext`, `AppShell`, rutas, layouts, filtros de jefatura y componentes compartidos.
7. Esqueletos de 10.2.

**Terminado cuando**:
- `npm install && npm run dev` abre la aplicación; se navega por todas las rutas; el selector de vista funciona; modo claro y oscuro iguales al prototipo.
- La barra de filtros de jefatura funciona y muestra la línea "Filtrado por: … — N técnicos" con el mismo texto que el prototipo.
- Las pruebas reproducen los números de referencia de la sección 11.
- Una prueba recorre el ciclo completo de una solicitud de EPP en el mock (tomar, reservar, marcar lista, entregar) y verifica que la tarea `epp` de cada técnico queda cerrada y que el catastro descuenta el stock.
- `npm run build` sin errores ni advertencias de tipos.

### 10.4 Paquete A — Jefatura: Resumen

**Posee**: `features/jefatura/resumen/**`.

**Depende de**: paquete 0. Inserta `<BloqueLogistica proyectoId grupoId />` (de D) entre la fila de cumplimiento y "Pendientes por responsable"; mientras D no termine, el esqueleto no muestra nada.

**Trabajo**: port de `renderResumen`, `renderRules`, `renderDiasChart`, `renderResp` y `copyReminder`. Los cálculos ya están en `domain/metricas.ts`; aquí solo se presentan.

**Terminado cuando**:
- Sin filtros, los cinco KPI, la barra de estados, las barras por área y las seis reglas muestran los valores de la sección 11.
- Lado a lado con el prototipo, a 1440, 1000 y 390 px, en claro y oscuro, no hay diferencias visibles de disposición, textos ni colores.
- Clic en un estado (barra o leyenda) y clic en el número de vencidas de un área llevan a Seguimiento con el filtro aplicado.
- Los tooltips tienen el mismo contenido que el prototipo.
- "Copiar recordatorio" produce el mismo texto que el prototipo, muestra el aviso "Recordatorio copiado" y el botón dice "Copiado" por 1,8 s.
- El gráfico reacciona al filtro de grupo y muestra "Sin técnicos para los filtros elegidos." cuando corresponde.

### 10.5 Paquete B — Jefatura: Seguimiento, Grupos y ficha

**Posee**: `features/jefatura/seguimiento/**`, `features/jefatura/grupos/**`, `features/jefatura/ficha/**`.

**Depende de**: paquete 0. Inserta `<LogisticaDelTecnico ingreso />` (de D) en la ficha, después de "Checklist por área".

**Trabajo**: port de `renderMatrix`, `renderGrupos` y `openTech`.

**Terminado cuando**:
- La matriz conserva: tres filas de encabezado fijas (áreas, tareas con su offset, "Vencidas en la selección"), primera columna fija, filas de grupo con su texto ("Día D lunes 16 nov · ingresa en 2 días hábiles · 6 técnicos · 3 tareas vencidas"), los cuatro órdenes y la casilla "Agrupar por grupo de ingreso".
- Cada marca muestra el mismo símbolo y tooltip que el prototipo en los siete estados de tarea.
- Clic o Enter sobre una fila abre la ficha (`?tecnico=`); Escape, el scrim y "Cerrar" la cierran; el foco entra al botón Cerrar.
- La ficha muestra encabezado, cuatro datos, recorrido de seis pasos con fechas y "meta", "Para mover hoy", checklist por área con dependencias y la línea final del pre-aviso. El caso cancelado (Valentina Soto) muestra "Ingreso cancelado: desiste antes de la firma de contrato".
- Grupos: tabla de avance (distribución por estado, avance, operativos, vencidas, área más atrasada, "Ver técnicos") y tabla de vencidas por grupo y área con su leyenda. Clic en la fila o el botón filtra y lleva a Seguimiento.
- Sin diferencias visibles con el prototipo a 1440, 1000 y 390 px, en claro y oscuro.

### 10.6 Paquete C — Logística: bandeja y detalle

**Posee**: `features/logistica/bandeja/**`, `features/logistica/solicitud/**`.

**Depende de**: paquete 0 (hooks de solicitudes y mutaciones, componentes de `components/logistica`).

**Diseño**. Usuario de bodega, no técnico: frases completas, una acción principal por pantalla, nada de siglas sin explicar.

Bandeja (`/logistica/bandeja`):
- Encabezado "Solicitudes" y cuatro pestañas con contador: **Por tomar**, **Mías**, **En curso**, **Entregadas**. Debajo, filtros: tipo, proyecto, búsqueda.
- Una lista en tabla, no tarjetas, ordenada por urgencia. Columnas:
  1. **Plazo**: `PlazoSolicitud` en grande ("Quedan 2 días hábiles") y debajo la fecha límite ("vie 13 nov · D−1").
  2. **Qué se pide**: tipo y resumen ("EPP · 4 técnicos · 28 unidades"); marca "Falta stock" si aplica; "Unitaria" o "Grupal".
  3. **Quién la pide**: proyecto, jefatura y grupo ("FTTH Región Norte · Carolina Méndez · Ingreso 16 nov"). En unitarias, el nombre del técnico.
  4. **Etapa**: `EstadoSolicitud`, avance de entrega ("3 de 5 entregadas") y "Tomada por Jorge Muñoz" o "Sin tomar".
  5. **Acción**: botón "Tomar" en las nuevas; "Abrir" en el resto.
- La fila completa abre el detalle. Bajo 760 px cada fila pasa a bloque apilado: plazo arriba, luego qué, quién y etapa.
- Vacíos con texto propio por pestaña ("No hay solicitudes por tomar.").

Detalle (`/logistica/solicitudes/:id`):
- Enlace "Volver a la bandeja". Título "EPP para 4 técnicos" con folio en monoespaciada.
- Franja de datos (misma forma que `.dr-facts`): Plazo, Quién la pide, Grupo y Día D, Tomada por.
- `PasosSolicitud` con las cinco etapas y la actual destacada.
- **Acción principal**: un solo botón grande con el texto de la tabla 5.3 y, debajo, una frase que explica qué falta si está deshabilitado ("Faltan 2 ítems por reservar"). Acciones secundarias como enlaces: "Liberar", "Volver a preparación".
- **Qué preparar**: tabla consolidada por ítem y talla (Ítem, Talla, Cantidad, Disponible en bodega, Estado) con las acciones "Reservar" y "Falta stock" por fila. Alterna con **Por técnico**: cada técnico con sus tallas, sus ítems y el botón "Entregar" cuando su línea está lista. Si está bloqueada: "Espera a TI: Cuenta y correo".
- "Falta stock" abre un diálogo breve: confirma el ítem y la talla, y permite una nota opcional para la jefatura ("llega el 18 nov"). El faltante se declara por ítem completo.
- Historial al final, del más reciente al más antiguo, y campo para agregar un comentario.
- `modo="lectura"` (jefatura): mismas secciones sin botones, con enlace "Volver al resumen".

**Terminado cuando**:
- Se puede recorrer en el mock el ciclo completo de una solicitud grupal de EPP: tomar, reservar, marcar un faltante, entregar parcialmente, resolver el faltante, entregar el resto. La solicitud termina "Entregada".
- Tras entregar, la matriz de jefatura muestra la tarea cerrada para esos técnicos sin recargar.
- Las acciones no permitidas no aparecen; los errores `conflicto`, `stock_insuficiente` y `linea_bloqueada` se muestran con una frase clara.
- Suite muestra "Crear cuentas" en vez de "Entregar" y explica la espera de TI.
- Usable a 390 px sin desplazamiento horizontal; claro y oscuro correctos.
- Todo operable con teclado; foco visible.

### 10.7 Paquete D — Logística: catastro y avisos a jefatura

**Posee**: `features/logistica/catastro/**`, `features/avisos/**`.

**Depende de**: paquete 0. No depende de C: enlaza a las rutas de solicitud, que ya existen.

**Diseño**.

Catastro (`/logistica/catastro`):
- Encabezado "Catastro de necesidades" con una frase de resumen ("7 ítems con faltante · 11 unidades por comprar").
- Filtros: categoría (EPP, Herramientas), proyecto, plazo (Próximos 5 días hábiles, Próximos 10, Todo) y casilla "Solo con faltante".
- Tabla agrupada por ítem, con una fila por talla. Columnas: Ítem, Talla, Necesario, Apartado, En bodega, Disponible, **Falta**, En compra, **Por comprar**, Primer plazo. "Falta" y "Por comprar" con color de semáforo. Fila de subtotal por ítem.
- Al abrir una fila (`DetalleSku`): quién lo necesita (solicitud, proyecto, grupo, técnicos, plazo, con enlace) y un formulario corto para corregir "En bodega" y "En compra".
- Botón "Copiar lista de compra": texto plano con ítem, talla y cantidad por comprar, mismo patrón que "Copiar recordatorio".
- Bajo 760 px se ocultan Apartado y En compra; quedan visibles Necesario, Disponible y Por comprar.

Avisos a jefatura: según la sección 6 (`BloqueLogistica`, `IndicadorAvisos`, `LogisticaDelTecnico`).

**Terminado cuando**:
- Las cifras del catastro cumplen las fórmulas de 5.4 y cambian al reservar, entregar o ajustar stock.
- Ajustar stock actualiza la fila y los avisos de falta de stock.
- El bloque de jefatura respeta los filtros de proyecto y grupo, y cambia sin recargar cuando bodega toma una solicitud o marca un faltante (verificable cambiando de vista con el selector).
- El contador de avisos distingue nuevos de ya vistos.
- La sección "Logística" de la ficha muestra las tres líneas del técnico con etapa, responsable y faltantes.
- Mismo criterio de responsive, tema y teclado que C.

---

## 11. Números de referencia

Obtenidos ejecutando el generador del prototipo (semilla `20261112`, corte 12 nov 2026), sin filtros. El paquete 0 los fija como pruebas; A y B los usan para comprobar su port.

| Dato | Valor |
|---|---|
| Ingresos | 37 (36 sin el cancelado) |
| Por proyecto | FTTH Región Norte 8 · Mantención HFC Centro 19 · Instalaciones Hogar Sur 10 |
| Por estado | Pre-aviso 4 · Contratado 0 · En preparación 5 · En inducción 7 · Equipamiento 1 · Operativo 19 · Cancelado 1 |
| Cancelado | Valentina Soto |
| Primeros tres | 1 Matías Araya, 2 Sebastián Cortés (ambos Instalaciones Hogar Sur), 3 Nicolás Reyes (Mantención HFC Centro); los tres Técnico de mantención, grupo `g10-12`, operativos |
| KPI Técnicos en proceso | 17 · "9 aún no ingresan · 8 en terreno" |
| KPI Con tareas vencidas | 7 · "10 tareas vencidas en total" |
| KPI Operativos | 19 · "de 36 ingresos del período" |
| KPI Días a operativo | 7,8 |
| KPI Tareas a tiempo | 76% · "294 de 385 con plazo cumplido" |

Cumplimiento por área (a tiempo / exigibles, %, vencidas, por vencer):

| Área | A tiempo | % | Vencidas | Por vencer |
|---|---|---|---|---|
| RRHH | 23 / 32 | 72 | 0 | 0 |
| Proyectos | 23 / 32 | 72 | 0 | 0 |
| Capacitación | 118 / 133 | 89 | 0 | 6 |
| Logística | 45 / 74 | 61 | 6 | 4 |
| TI | 42 / 47 | 89 | 0 | 3 |
| Flota | 32 / 47 | 68 | 3 | 0 |
| Acreditación | 11 / 20 | 55 | 1 | 0 |

Tareas de Logística por estado (36 ingresos vigentes):

| Tarea | ok | tarde | porvencer | vencida | pendiente | bloqueada |
|---|---|---|---|---|---|---|
| epp | 18 | 8 | 4 | 2 | 4 | 0 |
| suite | 18 | 5 | 0 | 4 | 2 | 7 |
| herr | 10 | 10 | 0 | 0 | 0 | 16 |

Solicitudes: 54 en total; abiertas 22 (EPP 6, Suite 8, herramientas 8); con entrega parcial 3 (EPP 1, Suite 2); unitarias 18.

---

## 12. Diseño

> **Lo visual de esta sección quedó reemplazado por [`DISENO-VISUAL.md`](DISENO-VISUAL.md)** (tema oscuro "CRM Dashboard"); lo que sigue vale solo en lo que ese documento no cambie.

- Tokens: los del prototipo, sin cambios. Se agregan solo `--r-lg: 8px` y `--scrim: rgba(10, 16, 24, .38)`, que el prototipo usa como valores literales.
- La vista de jefatura usa las clases de `prototipo.css` tal cual. No se "mejora" nada.
- Logística hereda el mismo lenguaje: superficies planas con borde de 1 px, tablas con encabezado en mayúsculas pequeñas, chips de semáforo, monoespaciada para folios y offsets. Sin sombras (salvo tooltip), sin gradientes, sin íconos decorativos, sin emojis. Las listas son tablas, no tarjetas.
- Color solo con significado: verde, ámbar y rojo para semáforo; azul para acción y selección. El botón primario es el único elemento con fondo `--accent`.
- Textos en español de Chile, frases completas y verbos en infinitivo en los botones ("Tomar solicitud", "Marcar lista para entrega").
- Responsive: cortes en 1000 px (rejillas a una columna), 900 px (KPI a dos columnas), 760 px (tablas de logística a bloques) y 560 px, como el prototipo. Sin desplazamiento horizontal de página; las tablas anchas se desplazan dentro de su contenedor.
- Accesibilidad: foco visible con el estilo del prototipo, `aria-current` en pestañas, `aria-label` en marcas y gráficos, panel lateral con Escape y devolución de foco, respeto de `prefers-reduced-motion`.

---

## 13. Decisiones a validar con el usuario

1. **Agrupación de solicitudes**: una por (grupo, proyecto, tipo). La alternativa es una sola por grupo que mezcle proyectos.
2. **Tres tipos separados** (EPP, herramientas, Suite), cada uno con su plazo, en vez de una solicitud única por técnico.
3. **Entrega por técnico** dentro de una solicitud grupal (permite entregas parciales).
4. **Catálogo, dotación por cargo y tallas** son de ejemplo; falta la lista real de Logística (pregunta abierta 5 del documento de contexto).
5. **Nombres de jefes de proyecto** inventados para el ejemplo.
6. **Plazo de Suite** = Día D, como en el prototipo; se muestra "En espera de TI" mientras no exista la cuenta.
7. **Feriados** no se descuentan (igual que el prototipo).
8. **Sin autenticación**: selector de vista y de persona. Las acciones de bodega se pierden al recargar mientras se use el mock.
9. **Ubicación del bloque de Logística** en el Resumen: bajo la fila de cumplimiento, para no alterar la parte alta ya aprobada.

---

## 14. Notas de implementación del paquete 0

`src/domain/types.ts` y `src/services/api.ts` **no se modificaron**: compilaron tal cual.

Precisiones que los paquetes A–D deben conocer:

- **Pestañas en la barra superior.** Como en el prototipo, las pestañas viven dentro de `header.top`. Los layouts las dibujan con `<Pestanas>` (exportado por `app/AppShell.tsx`, vía portal).
- **Identificadores del mock.** Ingresos `ing-01…ing-37` (técnicos `tec-01…`), grupos `g10-12…g11-23` (los del prototipo), proyectos `ftth-norte`, `hfc-centro`, `hogar-sur`, personas en minúsculas con guion (`jorge-munoz`, `jefatura-proyecto`…), solicitudes con `id = folio` (`SOL-0001`), líneas `SOL-0001-L1`, SKU `zapatos-seguridad:42`.
- **Hechos vs. derivados.** `domain/reglasIngreso.ts` exporta `IngresoHechos`/`TareaHechos` y `domain/solicitudes.ts` exporta `SolicitudHechos`/`LineaHechos`: lo que guarda el store; el resto se deriva en cada lectura.
- **Ayudas extra en domain/** (además de las listadas en §3): `fechas.ts` → `fmtCorto` ("vie 13 nov"), `fmtDecimal`, `pct`, `nombreDia`; `reglasIngreso.ts` → `textoDia` (diaTxt); `metricas.ts` → `colorNivel`, `kpis()` devuelve los cinco KPI ya formateados; `solicitudes.ts` → `calcularPlazo`, `lineasEntregables`, `itemsPorReservar`, `puedeMarcarLista`, `compararUrgencia`, `concordar`; `catastro.ts` → `compararTalla`, `comprometidoPorSku`; `components/MarcaTarea.tsx` → `textoMarca`, `IconoCheck`, `MarcaEjemplo`; `components/EstadoCarga.tsx` → `mensajeDeError`.
- **useFiltrosJefatura** expone `irConFiltro(clave, valor, vista?)` (equivale a `setFilter` + cambio de pestaña), `abrirTecnico(id)` / `cerrarTecnico()` y `search` para enlaces que conservan filtros.
- **Ruta `/jefatura/solicitudes/:id`** se monta fuera de `JefaturaLayout` (sin barra de filtros), dentro de un `<main class="wrap">`.
- **Clases agregadas** al final de `prototipo.css`, marcadas como extensiones: `.btn.primario`, estado deshabilitado de `.btn` y `.estado-carga`.
- **Estado inicial del mock (§4.3).** La "una que se deja nueva" entre las vencidas sin entregas es la de Suite (su ítem no controla stock, no admite faltante). Si el azar no deja al menos una `tomada`, una `en_preparacion` o dos con falta de stock, el generador las fuerza; con la semilla actual no hace falta. Resultado: 32 entregadas, 13 nuevas, 3 tomadas, 3 en preparación, 3 listas; 8 SKU con faltante.
- **Actividad de Logística** lista solo eventos con autor (excluye los del sistema, como "Solicitud creada").
- `.env.example` documenta las variables de entorno.
