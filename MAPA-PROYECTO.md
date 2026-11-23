# Mapa de proyecto — Traza Ingresos

> Documento rector para ordenar el proyecto: **dónde estamos, cómo fluye la aplicación, qué sabe cada área y qué falta para pasar de prototipo a producto**.
> Preparado por el rol de arquitectura / señor informático · 23 nov 2026.
> Los diagramas están en Mermaid: se ven solos en Obsidian, GitHub y la mayoría de editores Markdown.
>
> ⚠️ **Estado de los plazos:** todos los offsets (D−3, D−1, D+5…) son **propuestas de diseño del prototipo, no días medidos**.
>
> ✅ **Alcance cerrado (23 nov):** empieza con **contrato firmado** · termina en **técnico operativo** · operan **Bodega, RRHH, Jefatura y Acreditación**. Los plazos se anclan a la **fecha de firma** (`F+n`) y las áreas externas (Cap/TI/Flota) avisan por correo a **RRHH**, que registra el cierre. Detalle y flujo completo de las 15 tareas en [`ALCANCE.md`](ALCANCE.md) §8.
>
> 🔎 **Nota:** los diagramas de este documento describen el flujo propuesto original; las secciones afectadas están marcadas como *"ajustar según ALCANCE.md"*.

---

![Flujo de funcionamiento de Traza Ingresos](FLUJO-TRAZA-INGRESOS.png)

*Flujo con el alcance ya cerrado. Los plazos son propuestas sin medir.*

---

## 0. Diagnóstico: dónde estamos realmente

Antes de dibujar nada, conviene corregir la percepción de partida.

| Percepción inicial | Realidad verificada hoy |
|---|---|
| "Solo tengo el mockup" | Existe `panel-jefatura.html` (prototipo aprobado) **y** una aplicación React completa que lo replica y amplía |
| "Ideas locas sin forma" | Hay 3 documentos base: `contexto-ingresos.md` (AS-IS/TO-BE), `frontend/ARQUITECTURA.md` (14 secciones) y `frontend/DISENO-VISUAL.md` (rediseño) |
| "No hay código" | 122 archivos en `frontend/src`: dominio, mock determinista, capa de servicios, 7 áreas modeladas, 2 vistas, 6 pantallas, ayudas de gráficos |
| "No sabemos si funciona" | `npm run typecheck` ✅ · `npm test` → **106/106** ✅ · `npm run build` ✅ |

**Conclusión del arquitecto:** el proyecto ya superó la fase de idea. Lo que hay es un **prototipo funcional con datos de ejemplo** que demuestra un proceso *propuesto* de punta a punta. El trabajo que sigue es, en este orden: **(1) cerrar el alcance** ([`ALCANCE.md`](ALCANCE.md)), **(2) definir y medir los plazos con las áreas**, y recién entonces **(3) conectar un backend**. Las cifras de este documento son de simulación, no mediciones.

Datos de ejemplo vigentes (semilla `20261112`, corte 12 nov 2026): 37 ingresos, 54 solicitudes (22 abiertas), 7 áreas, 15 tareas por técnico, 385 tareas exigibles.

---

## 1. Mapa de la aplicación

### 1.1 Contexto del sistema — quién habla con quién

```mermaid
flowchart TB
    RRHH["RRHH / Reclutamiento<br/>registra ficha del técnico"] --> SIS
    subgraph SIS["Plataforma Traza Ingresos"]
        REG["Motor de reglas<br/>15 tareas, plazos, dependencias"]
        DB[("Base de datos<br/>ingresos · tareas · eventos")]
        MOT["Monitor diario<br/>por vencer / vencido"]
        NOT["Avisos y escalamiento"]
        DASH["Panel y métricas"]
        REG --> DB --> MOT --> NOT --> DASH
    end
    SIS --> AREAS["Logística · TI · Capacitación<br/>Flota · Acreditación<br/>Jefes de proyecto"]
    NOT --> CANAL["Correo / Teams<br/>(futuro)"]
    AREAS -- "cierran sus tareas" --> SIS
    SIS <-.->|"opcional / a futuro"| ACT["Aplicativo interno actual"]
    SIS <-.->|"a futuro"| SUITE["Suite de Logística"]
```

**Idea clave:** un solo caso (`Ingreso`) es la fuente de verdad. Las áreas no reciben un correo masivo: entran a ver **sus** tareas con responsable y plazo.

### 1.2 Flujo de navegación — del login a cada pantalla

```mermaid
flowchart TD
    INICIO([Abrir aplicación "/"]) --> SESION{¿Sesión guardada?}
    SESION -- No --> ELEGIR["Selector de vista:<br/>Jefatura de proyecto / Logística-Bodega"]
    SESION -- Sí --> PORTADA["Redirección a la portada del rol"]
    ELEGIR --> JEF
    ELEGIR --> LOG

    subgraph VJ["Vista Jefatura de proyecto"]
        J1["/jefatura/resumen<br/>KPI · áreas · flujo · solicitudes a Logística"]
        J2["/jefatura/seguimiento<br/>matriz técnico × 15 tareas"]
        J3["/jefatura/grupos<br/>avance y vencidas por cohorte"]
        J4["Ficha del técnico (Drawer)<br/>6 pasos + checklist por área"]
        J5["/jefatura/solicitudes/:id<br/>detalle en modo lectura"]
    end

    subgraph VL["Vista Logística / Bodega"]
        L1["/logistica/bandeja<br/>Por tomar · Mías · En curso · Entregadas"]
        L2["/logistica/solicitudes/:id<br/>tomar · preparar · reservar · entregar"]
        L3["/logistica/catastro<br/>stock, faltantes y lista de compra"]
    end

    PORTADA --> J1
    J1 --> J2 & J3 & J4
    J1 -- "Aviso → Ver solicitud" --> J5
    J5 -. "misma pantalla, sin botones" .-> L2
    PORTADA --> L1
    L1 --> L2 --> L3

    L2 -- "Entregar línea" --> MUT["Mutación en el mock / backend"]
    MUT -. "react-query invalida la caché" .-> J1
    MUT -.-> L3
    MUT -.-> J4
```

**Sincronización:** cuando bodega entrega una línea, se cierra la tarea `epp` / `suite` / `herr` del técnico. La matriz de jefatura, los KPI y el cumplimiento por área cambian **sin recargar**. Ese es el corazón del producto.

### 1.3 Flujo de datos — una sola fuente de verdad

```mermaid
flowchart LR
    A["RRHH: técnico + Día D<br/>+ proyecto + cargo"] --> B["INGRESO (raíz)"]
    B --> C["Motor de reglas<br/>plazo = D + offset hábil"]
    C --> D["TareaIngreso<br/>plazo · cerradaEl · estado<br/>atraso · bloqueadaPor"]
    B --> E["SOLICITUDES<br/>por grupo · proyecto · tipo"]
    D -- "epp / suite / herr" --> E
    E --> F["LÍNEAS<br/>una por técnico"]
    F --> G["ÍTEMS<br/>ítem + talla = SKU"]
    G --> H["STOCK por SKU"]
    H --> I["CATASTRO<br/>necesario · apartado · disponible<br/>faltante · por comprar"]
    D --> J["MÉTRICAS<br/>KPI · cumplimiento · reglas de flujo"]
    E --> K["AVISOS + resumen logístico"]
    F -- "entregar cierra la tarea" --> D
    J --> L["Vista Jefatura"]
    K --> L
    I --> M["Vista Logística"]
    E --> M
```

**Regla de oro:** los *hechos* se guardan (quién, cuándo, qué se cerró); los *estados derivados* se calculan siempre a la fecha de corte (semáforo, atraso, avisos, catastro). Así jefatura y bodega nunca se contradicen.

### 1.4 Flujo de negocio extremo a extremo (ciclo de un técnico)

```mermaid
sequenceDiagram
    participant RH as RRHH
    participant SYS as Sistema
    participant JP as Jefe de proyecto
    participant CAP as Capacitación
    participant LOG as Logística / Bodega
    participant TI as TI
    participant FL as Flota
    participant AC as Acreditación

    RH->>SYS: Firma de contrato → alta del caso (disparador decidido)
    Note over RH,SYS: Ajustar según ALCANCE.md: no hay pre-aviso en el sistema
    SYS->>JP: Confirma asignación y Día D (D se conoce al firmar)
    SYS->>CAP: Agenda ACHS / CAEM online / Fácil
    SYS->>LOG: Genera solicitudes EPP, Suite y herramientas
    SYS->>FL: Reserva camioneta
    SYS->>AC: Acreditación ante mandante
    RH->>SYS: Firma de contrato → CONFIRMACIÓN
    SYS->>TI: Crea cuenta y correo (D−1)
    TI-->>LOG: Cuenta lista → habilita Suite
    LOG->>CAP: EPP entregado antes del CAEM práctico (D−1)
    Note over SYS,CAP: Llega el Día D → inducción → CAEM práctico (D+4)
    CAP-->>TI: CAEM práctico aprobado → habilita celular
    CAP-->>LOG: CAEM práctico aprobado → habilita herramientas
    CAP-->>FL: CAEM práctico aprobado → habilita entrega de camioneta
    LOG->>SYS: Entrega herramientas (D+5)
    TI->>SYS: Entrega celular (D+5)
    FL->>SYS: Entrega camioneta (D+5)
    SYS->>JP: Técnico OPERATIVO + tiempo medido por área
```

**Dependencias críticas (las que hay que vigilar siempre):**
1. `contrato` → `cuenta` (TI) → `suite` (Logística).
2. `epp` (Logística) → `caemPr` (Capacitación). **Romper esto es el riesgo #1 del negocio.**
3. `caemPr` → `herr` (Logística), `cel` (TI), `entrega` (Flota); y `reserva` → `entrega`.

### 1.5 Máquinas de estado

**Ciclo de vida del ingreso**

```mermaid
stateDiagram-v2
    [*] --> PreAviso: propuesta original (ajustar según ALCANCE.md)
    PreAviso --> Cancelado: desiste / no firma
    PreAviso --> Contratado: firma de contrato → nuevo disparador real
    Contratado --> Preparacion: tareas pre-ingreso en curso
    Preparacion --> Induccion: llega el Día D
    Induccion --> Equipamiento: CAEM práctico aprobado
    Equipamiento --> Operativo: camioneta + celular + herramientas
    Operativo --> [*]
    Cancelado --> [*]
    note right of Preparacion
        Semáforo transversal:
        verde = a tiempo
        amarillo = por vencer
        rojo = vencido → escala a jefatura
    end note
```

**Ciclo de vida de una solicitud de bodega**

```mermaid
stateDiagram-v2
    [*] --> nueva: la genera el sistema al dar el alta
    nueva --> tomada: Tomar
    tomada --> nueva: Liberar
    tomada --> en_preparacion: Empezar a preparar
    en_preparacion --> nueva: Liberar (sin entregas)
    en_preparacion --> lista: Marcar lista
    lista --> en_preparacion: Volver a preparación / marcar faltante
    en_preparacion --> entregada: última línea entregada
    lista --> entregada: última línea entregada
    nueva --> anulada: todos los técnicos cancelan
    tomada --> anulada
    en_preparacion --> anulada
    lista --> anulada
    entregada --> [*]
    anulada --> [*]
```

*Observación arquitectural:* "Falta stock" **no es un estado**, es una marca transversal. La solicitud sigue en su etapa y se le muestra el aviso correspondiente.

---

## 2. Mapa de áreas — conocimiento del negocio

Offsets en **días hábiles** respecto del Día D (D−1 = un día hábil antes). ⚠️ Son **propuestas sin medir**: sirven para que el prototipo sea demostrable, no para reportar cumplimiento real. Ver `ALCANCE.md` §5.

| Área | Tareas (offset) | Depende de | Qué hace en la aplicación | Dolor en el AS-IS | Cumplimiento (datos de ejemplo) |
|---|---|---|---|---|---|
| **RRHH** | Firma de contrato (−3) | — | Registra la ficha; su cierre activa la cuenta de TI | El correo masivo no tiene responsable ni confirmación | 72% · 23/32 · 0 vencidas |
| **Proyectos** | Confirma asignación y Día D (−3) | — | Jefe confirma D, recibe avisos y es quien **pide** a bodega | Se entera el mismo día del ingreso | 72% · 23/32 · 0 vencidas |
| **Capacitación** | Agenda (−3) · ACHS (+1) · CAEM online (+2) · Fácil (+3) · CAEM práctico (+4) | CAEM práctico ← EPP y CAEM online | Ve el checklist de cursos y la "persona a cargo" del técnico | Arma los cursos con un día de aviso | 89% · 118/133 · 6 por vencer |
| **Logística / Bodega** | EPP por talla (−1) · Cuenta Suite (0) · Herramientas (+5) | Suite ← cuenta TI · Herramientas ← CAEM práctico | Bandeja, detalle de solicitud, reservas, entregas parciales, catastro y lista de compra | Consigue el EPP a contrarreloj, ya con el técnico presente | 61% · 45/74 · **6 vencidas**, 4 por vencer |
| **TI** | Cuenta y correo (−1) · Celular (+5) | Cuenta ← contrato · Celular ← CAEM práctico | Cierra sus tareas; su cuenta habilita Suite automáticamente | Se entera el mismo día | 89% · 42/47 · 3 por vencer |
| **Flota** | Reserva (+2) · Entrega (+5) | Entrega ← CAEM práctico y reserva | Cierra reserva y entrega de camioneta | Se entera el mismo día | 68% · 32/47 · **3 vencidas** |
| **Acreditación** | Acreditación ante mandante (+5) | — | Registra el trámite ante el cliente | Proceso opaco: no se sabe qué hace ni cuánto tarda | 55% · 11/20 · 1 vencida |

### 2.1 Responsables por proyecto (datos de ejemplo, a validar)

| Proyecto | Jefatura (solicitante) | Bodega que atiende |
|---|---|---|
| FTTH Región Norte | Carolina Méndez | Jorge Muñoz |
| Mantención HFC Centro | Rodrigo Salazar | Jorge Muñoz |
| Instalaciones Hogar Sur | Patricia Olguín | Camila Vera |

### 2.2 Lo que cada área necesita saber del sistema

- **RRHH** es el *disparador*: sin contrato firmado no existe el caso. ✅ Decidido: con `F` como ancla y `D` conocido al firmar. Hoy el alta es un generador determinista; en producción debe ser un formulario. 🔴 Falta medir `M` (días entre firma e ingreso) para convertir las 15 fórmulas en plazos.
- **Jefatura de proyecto** no "hace" tareas de bodega, pero recibe **avisos** cuando una solicitud está atrasada, sin tomar o con falta de stock, y ve el mismo detalle de solicitud en modo lectura.
- **Logística** es el único área con flujo propio dentro de la app (máquina de estados de 5 etapas + entregas parciales por técnico + catastro de stock).
- **Capacitación, TI, Flota y Acreditación** hoy solo cierran tareas; no tienen vista propia. Esa es una brecha de adopción (sección 6).
- **Acreditación** es el área con más preguntas abiertas: qué trámite hace, con qué mandante y cuál es su plazo real.

---

## 3. Mapa de pantallas y rutas

| Ruta | Pantalla | Usuario | Para qué sirve |
|---|---|---|---|
| `/` | Redirección según rol | ambos | Atajo a la portada guardada |
| `/jefatura/resumen` | Resumen | Jefatura | 5 KPI, distribución de estados, días a operativo, cumplimiento por área, reglas de flujo, pendientes y bloque de Logística |
| `/jefatura/seguimiento` | Seguimiento por área | Jefatura | Matriz técnico × 15 tareas con marcas de estado, filtros y orden configurable |
| `/jefatura/grupos` | Grupos de ingreso | Jefatura | Avance por cohorte y mapa de vencidas por grupo y área |
| `?tecnico=` (en cualquier vista) | Ficha del técnico | Jefatura | Recorrido de 6 pasos, "para mover hoy", checklist y logística del técnico |
| `/jefatura/solicitudes/:id` | Detalle (lectura) | Jefatura | Ver qué pasa con una solicitud desde un aviso |
| `/logistica/bandeja` | Bandeja | Bodega | Solicitudes ordenadas por urgencia, 4 pestañas con contador |
| `/logistica/solicitudes/:id` | Detalle (gestión) | Bodega | Tomar, preparar, reservar, declarar faltante, entregar |
| `/logistica/catastro` | Catastro | Bodega | Necesario vs. stock, faltantes y lista de compra |

Filtros de jefatura (se conservan al cambiar de pestaña): `proyecto`, `grupo`, `estado`, `area`, `q`, `tecnico`.

---

## 4. Modelo de datos en una mirada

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

**Hechos vs. derivados:** se guardan `plazo`, `cerradaEl`, reservas y entregas. Se derivan `estado`, `atraso`, `bloqueadaPor`, semáforos, avisos, catastro y métricas. El archivo `domain/types.ts` es el contrato que el backend deberá cumplir; las funciones de `src/domain/` son la especificación ejecutable.

---

## 5. Reglas de oro (no reabrir sin motivo)

1. **Una solicitud por (grupo, proyecto, tipo)** — EPP, herramientas y Suite tienen plazos distintos y responden a bodegas distintas.
2. **Entrega por técnico** dentro de una solicitud grupal: permite entregas parciales si falta una talla.
3. **EPP antes del CAEM práctico**: es la regla crítica del negocio y la que genera el aviso `epp_en_riesgo_caem`.
4. **Tareas "bloqueadas" no se imputan a su área**: el atraso de una tarea bloqueada es responsabilidad del área que falta.
5. **Cumplimiento por área**: solo cuentan tareas con `plazo ≤ hoy`, no anuladas y no bloqueadas. Meta ≥ 90%; riesgo ≥ 75%.
6. **Días hábiles**, no corridos. Hoy no se descuentan feriados (el mock los deja vacíos a propósito).
7. **Avisos se calculan, no se guardan**: desaparecen cuando la condición se resuelve.
8. **Etiquetas y textos del prototipo aprobado** son inmutables; los cambios de una área se resuelven en datos, no renombrando estados.

---

## 6. Brechas para "tomar forma" (de prototipo a producto)

| # | Brecha | Impacto | Prioridad | Decisión que necesito de ti |
|---|---|---|---|---|
| 1 | Backend y persistencia: el mock es en memoria, se pierde al recargar | Ninguna acción de bodega sobrevive | **Alta** | ¿Armamos API propia (REST ya especificada en `ARQUITECTURA.md §7.2`) o extendemos el aplicativo actual? |
| 2 | Alta de ingreso desde RRHH | Hoy los 37 ingresos son un generador con semilla fija | **Alta** | ¿Quién carga la ficha y con qué datos mínimos (Día D, proyecto, cargo, tallas)? |
| 3 | Autenticación y permisos | El selector de vista es solo demostrativo | **Alta** | ¿SSO/Teams, usuarios propios o se usa el aplicativo interno? |
| 4 | Catálogo, dotación y tallas reales | Las 15 líneas del catastro son inventadas | **Alta** | Necesito la lista real de Logística por cargo y proyecto |
| 5 | Notificaciones a las áreas | Los avisos existen en pantalla, pero nadie los recibe | Media | ¿Correo, Teams o WhatsApp? ¿A quién se escala? |
| 6 | Feriados en el cálculo de plazos | Los plazos pueden quedar mal en semanas con feriado | Media | ¿Dónde se obtiene el calendario de feriados? |
| 7 | Acreditación sin definir | 55% de cumplimiento y no sabemos qué mide | Media | ¿Trámite con mandante? ¿Quién lo hace y cuál es su plazo? |
| 8 | ✅ Resuelta | Operan **Bodega, RRHH, Jefatura y Acreditación**; Cap/TI/Flota avisan por correo a RRHH | Alta | ✅ AL-08: RRHH registra el cierre. Falta diseñar esa acción y la vista de acreditación |
| 9 | Reglas por proyecto / mandante | El checklist es único para todos | Media | ¿Hay EPP, herramientas o acreditaciones distintas por cliente? |
| 10 | Despliegue | `createBrowserRouter` necesita que el servidor devuelva `index.html` | Media | ¿Static hosting con hash router o servidor con fallback? |
| 11 | Bitácora de tareas (no solo de solicitudes) | No se puede auditar quién cerró cada tarea de otras áreas | Baja | ¿Se agrega junto con el backend? |

### Preguntas abiertas heredadas del contexto (para la reunión con áreas)

1. 🔴 ¿Qué hace exactamente Acreditación y cuánto tarda? (área con vista nueva)
2. ✅ **Resuelta:** la fecha D se conoce al firmar (AL-06). Falta medir `M`.
3. ¿Qué tareas no pueden empezar antes de la firma?
4. ¿Quién es dueño del aplicativo interno actual, en qué tecnología está y es modificable?
5. ¿Hay diferencias de checklist por proyecto?
6. ¿Por qué canal reciben avisos las áreas hoy? (para Cap/TI/Flota ya se decidió correo a RRHH)

---

## 7. Hoja de ruta propuesta

```mermaid
flowchart LR
    F0["Fase 0 · Validar<br/>1-2 sem"] --> F1["Fase 1 · Backend<br/>2-3 sem"] --> F2["Fase 2 · Alta + roles<br/>1-2 sem"] --> F3["Fase 3 · Avisos<br/>1-2 sem"] --> F4["Fase 4 · Integraciones"]
```

- **Fase 0 — Medir.** ✅ Alcance ya cerrado (AL-01…AL-06). Medir primero `M` con RRHH, luego los 15 plazos con cada área, además del catálogo, tallas y feriados. *Entregable: `ALCANCE.md` §8 con plazos reales y `VALIDACION-AREAS.md` completo.*
- **Fase 1 — Backend mínimo.** Implementar los 17 endpoints de `ARQUITECTURA.md §7.2`, persistencia y cambiar `VITE_API_MODE=http`. *Entregable: las mismas 106 pruebas pasando contra el contrato real y datos que sobreviven al recargar.*
- **Fase 2 — Alta de ingreso y roles.** RRHH crea casos al firmar; login con **4 roles** (Bodega, RRHH, Jefatura, Acreditación); pantalla de alta y vista de acreditación. *Entregable: fin del selector demostrativo.*
- **Fase 3 — Notificaciones y escalamiento.** Reutilizar los avisos ya calculados; enviar por el canal que se decida. *Entregable: las áreas se enteran sin entrar a la app.*
- **Fase 4 — Integraciones y escalabilidad.** Suite, aplicativo actual y extensión del modelo a egresos/traslados.

---

## 8. Cómo trabajar desde aquí

```bash
cd "frontend"
npm install
npm run dev        # http://localhost:5173
npm test           # 106 pruebas
npm run typecheck
npm run build
```

Documentación de detalle (no duplicar en este archivo):

| Quiero saber sobre… | Ir a |
|---|---|
| Proceso AS-IS / TO-BE y preguntas de negocio | `contexto-ingresos.md` |
| Modelo de datos, reglas, API y plan de paquetes | `frontend/ARQUITECTURA.md` |
| Colores, layout y gráficos | `frontend/DISENO-VISUAL.md` |
| Prototipo visual aprobado | `panel-jefatura.html` |
| Alcance cerrado y flujo de 15 tareas | [`ALCANCE.md`](ALCANCE.md) |
| Planilla para medir `M` | [`MEDICION-M.xlsx`](MEDICION-M.xlsx) |
| Imagen del flujo de funcionamiento | `FLUJO-TRAZA-INGRESOS.png` |
| Guía de sesiones y supuestos por área | [`VALIDACION-AREAS.md`](VALIDACION-AREAS.md) |
| Contrato de tipos y servicios | `frontend/src/domain/types.ts` · `frontend/src/services/api.ts` |

> **Orden de trabajo:** ✅ alcance cerrado (6 decisiones) → 🔴 medir `M` con la planilla → medir los 15 plazos con cada área (`VALIDACION-AREAS.md`) → backend.
>
> **Siguiente paso concreto:** RRHH completa `MEDICION-M.xlsx` con 5–10 pares firma/ingreso. Con el M mínimo convertimos las fórmulas en plazos y recién abrimos las sesiones por área.
