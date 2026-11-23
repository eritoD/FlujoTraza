# Contexto: Flujo de ingreso de técnicos (AS-IS / TO-BE)

> Documento base para contextualizar a otros modelos y al equipo.
> Empresa del rubro telecomunicaciones, con múltiples proyectos distintos.
> Los plazos son referenciales (semana laboral, lunes a viernes) y deben validarse con cada área.

## Glosario

| Término | Significado |
|---|---|
| Preocupacional | Examen médico previo a la contratación |
| ACHS | Curso de seguridad (mutualidad) |
| CAEM | Curso con dos partes: **online** primero y **práctico** después |
| Fácil | Curso interno de inducción |
| EPP | Elementos de Protección Personal; deben estar entregados **antes del CAEM práctico** |
| Suite | Aplicación de Logística para asignar y controlar materiales. Requiere que TI haya creado la cuenta del técnico |
| Persona a cargo del técnico | Responsable de Capacitación que acompaña los cursos de la primera semana |
| Día D | Día de ingreso del técnico |

## Áreas involucradas

RRHH · Logística (bodega) · TI · Capacitación · Flota · Acreditación · Proyectos (Jefe de Proyecto)

---

## 1. AS-IS: proceso actual

### 1.1 Flujo

```mermaid
flowchart TD
    subgraph REC["RRHH / Reclutamiento"]
        A([Técnico postula]) --> B[Revisión de CV]
        B --> C[Contacto con el candidato]
        C --> D[Examen preocupacional]
        D --> E{¿Aprueba?}
        E -- No --> X([Fin del proceso])
        E -- Sí --> F[Contratación y firma de contrato]
        F --> G[/"⚠ Correo masivo de nuevo ingreso"/]
    end

    G -.->|se pierde entre otros correos| L1 & T1 & C1 & F1 & AC1 & P1

    subgraph CAP["Capacitación"]
        C1["⚠ Se entera el mismo día"] --> C2["Cursos ACHS + CAEM online + Fácil (~1 semana)"]
        C2 --> C3[CAEM práctico]
    end

    subgraph LOG["Logística / Bodega"]
        L1["⚠ Se entera con el técnico ya presente"] --> L2["⚠ Consigue y entrega EPP a contrarreloj"]
        L3[Crea cuenta Suite]
        L4[Entrega herramientas]
    end

    subgraph TI["TI"]
        T1["⚠ Se entera el mismo día"] --> T2[Crea cuenta y correo]
        T3[Asigna celular]
    end

    subgraph FLO["Flota"]
        F1["⚠ Se entera el mismo día"] --> F2[Asigna camioneta]
    end

    subgraph ACR["Acreditación"]
        AC1["⚠ Se entera el mismo día"] --> AC2[Acredita al técnico]
    end

    subgraph PRO["Proyectos"]
        P1["⚠ Jefe de Proyecto se entera el mismo día"] --> P2[Recibe técnico en su proyecto]
    end

    L2 -->|EPP obligatorio antes de| C3
    T2 -->|habilita| L3
    C3 --> F2 & T3 & L4
    F2 & T3 & L4 & AC2 & L3 --> Z(["Técnico operativo: más de 1 semana después, sin registro de cuánto tardó cada área"])
    Z --> P2

    classDef dolor fill:#fde2e1,stroke:#c0392b,color:#7b1d14
    class G,C1,L1,L2,T1,F1,AC1,P1 dolor
```

### 1.2 Línea de tiempo actual (referencial)

```mermaid
gantt
    title AS-IS: primera semana del técnico (todo parte el Día D)
    dateFormat YYYY-MM-DD
    axisFormat %a %d
    excludes weekends

    section RRHH
    Firma y correo masivo                 :milestone, m1, 2026-01-05, 0d
    section Capacitación
    ACHS + CAEM online + Fácil            :c1, 2026-01-05, 4d
    CAEM práctico                         :c2, after c1, 1d
    section Logística
    Se entera y consigue EPP (contrarreloj) :crit, l1, 2026-01-05, 4d
    Cuenta Suite (espera a TI)            :l2, after t1, 1d
    Herramientas                          :l3, after c2, 2d
    section TI
    Cuenta y correo                       :t1, 2026-01-05, 2d
    Celular                               :t2, after c2, 2d
    section Flota
    Camioneta                             :f1, after c2, 2d
```

### 1.3 Problemas identificados

1. **El único disparador es un correo masivo**, sin responsable, plazo ni confirmación de lectura.
2. **Todas las áreas se enteran el Día D**, sin tiempo para anticiparse.
3. **Logística corre contra el reloj** para tener el EPP antes del CAEM práctico.
4. **Hay dependencias ocultas**: Suite depende de la cuenta TI, el CAEM práctico depende del EPP y el equipamiento final depende del CAEM práctico. Nadie las ve completas.
5. **No existe medición**: no se sabe cuánto tarda cada área ni dónde se traba un ingreso.
6. **No existe una vista del estado** de cada técnico ni para bodega ni para jefaturas.

---

## 2. TO-BE: proceso propuesto

**Cambios clave:**

- **Aviso en dos etapas.** Un *pre-aviso* sale cuando el técnico aprueba el preocupacional. La *confirmación* sale con la firma del contrato. Así las áreas ganan días de anticipación.
- **Cada ingreso es un caso** con fecha D, proyecto y cargo. El sistema genera tareas por área con **responsable y fecha límite calculada desde D**.
- **Las dependencias son explícitas.** Por ejemplo, la tarea Suite se habilita sola cuando TI cierra la cuenta.
- **Hay recordatorios y escalamiento** cuando una tarea está por vencer o ya venció.
- **Hay un panel con métricas** que muestra el estado por técnico y el desempeño por área.

### 2.1 Flujo

```mermaid
flowchart TD
    subgraph REC["RRHH / Reclutamiento"]
        A([Técnico postula]) --> B[Revisión de CV] --> C[Contacto] --> D[Examen preocupacional]
        D --> E{¿Aprueba?}
        E -- No --> X([Fin del proceso])
        E -- Sí --> F["Registra ficha de ingreso: fecha D, proyecto, cargo"]
        F --> G[Firma de contrato]
    end

    subgraph SIS["Sistema de ingresos"]
        S1["PRE-AVISO: genera checklist por área con plazos calculados desde D"]
        S2["CONFIRMACIÓN: activa tareas que requieren contrato firmado"]
        S3{"Monitoreo diario: ¿tarea por vencer o vencida?"}
        S4["Recordatorio al responsable y escalamiento a la jefatura"]
        S5[("Registro de eventos: cada tarea creada, cerrada o atrasada")]
        S6["Panel: estado por técnico, semáforo y métricas"]
        S1 & S2 --> S3
        S3 -- Sí --> S4 --> S5
        S3 -- No --> S5
        S5 --> S6
    end

    F --> S1
    G --> S2

    subgraph CAP["Capacitación"]
        C1["Agenda ACHS, CAEM online y Fácil (D-3)"] --> C2["Cursos semana 1 (D a D+3)"] --> C3["CAEM práctico (D+4)"]
    end

    subgraph LOG["Logística / Bodega"]
        L1["Prepara EPP por talla (límite D-1)"]
        L2["Crea cuenta Suite (se habilita al cerrar TI)"]
        L3["Prepara herramientas (D+5)"]
    end

    subgraph TI["TI"]
        T1["Cuenta y correo (D-1)"]
        T2["Celular (D+5)"]
    end

    subgraph FLO["Flota"]
        F1["Reserva camioneta (D+2)"] --> F2["Entrega camioneta (D+5)"]
    end

    subgraph ACR["Acreditación"]
        AC1["Acreditación del técnico (plazo por definir)"]
    end

    subgraph PRO["Proyectos"]
        P1["Jefe de Proyecto confirma asignación y fecha D (D-3)"]
    end

    S1 --> C1 & L1 & F1 & AC1 & P1
    S2 --> T1
    T1 -->|dependencia automática| L2
    L1 -->|EPP antes de| C3
    C3 --> T2 & F2 & L3

    T2 & F2 & L3 & AC1 & L2 --> Z(["Técnico operativo: tiempo total y tiempo por área medidos"])

    classDef sistema fill:#e3f0ff,stroke:#2b6cb0,color:#1a365d
    classDef meta fill:#e6f6ea,stroke:#2f855a,color:#1c4532
    class S1,S2,S3,S4,S5,S6 sistema
    class Z meta
```

### 2.2 Ciclo de vida de un ingreso (estados)

```mermaid
stateDiagram-v2
    [*] --> PreAviso: Preocupacional aprobado
    PreAviso --> Cancelado: No firma / desiste
    PreAviso --> Contratado: Firma de contrato
    Contratado --> EnPreparacion: Tareas pre-ingreso en curso
    EnPreparacion --> EnInduccion: Llega el Día D
    EnInduccion --> Equipamiento: CAEM práctico aprobado
    Equipamiento --> Operativo: Camioneta, celular y herramientas entregados
    Operativo --> [*]
    Cancelado --> [*]

    note right of EnPreparacion
        Semáforo transversal en cualquier estado:
        verde = a tiempo
        amarillo = tarea por vencer
        rojo = tarea vencida (escala a jefatura)
    end note
```

### 2.3 Línea de tiempo propuesta (referencial)

```mermaid
gantt
    title TO-BE: las áreas se preparan antes del Día D
    dateFormat YYYY-MM-DD
    axisFormat %a %d
    excludes weekends

    section RRHH
    Pre-aviso (preocupacional aprobado)   :milestone, m0, 2025-12-29, 0d
    Firma de contrato                      :milestone, m1, 2026-01-01, 0d
    Día D (ingreso)                        :milestone, m2, 2026-01-05, 0d
    section Proyectos
    Confirma asignación                    :p1, 2025-12-29, 2d
    section Capacitación
    Agenda cursos                          :c0, 2025-12-29, 2d
    ACHS + CAEM online + Fácil             :c1, 2026-01-05, 4d
    CAEM práctico                          :c2, after c1, 1d
    section Logística
    Prepara EPP                            :l1, 2025-12-29, 4d
    Cuenta Suite                           :l2, after t1, 1d
    Herramientas                           :l3, 2026-01-08, 2d
    section TI
    Cuenta y correo                        :t1, 2026-01-01, 1d
    Celular                                :t2, 2026-01-08, 2d
    section Flota
    Reserva y entrega camioneta            :f1, 2026-01-05, 5d
```

### 2.4 Métricas que habilita

| Métrica | Pregunta que responde |
|---|---|
| Tiempo aviso → operativo | ¿Cuánto tarda en total un técnico en quedar productivo? |
| % de tareas a tiempo por área | ¿Qué área cumple y cuál se atrasa? |
| Tiempo promedio por tarea | ¿Dónde está el cuello de botella? |
| Técnicos sin EPP al CAEM práctico | ¿Cuántas veces se rompe la regla crítica? |
| Ingresos en riesgo (semáforo rojo) | ¿A quién hay que llamar hoy? |
| Días de anticipación del aviso | ¿Con cuánto margen se están enterando las áreas? |
| Ingresos por proyecto / mes | ¿Qué proyectos demandan más recursos de Logística, Flota o TI? |

---

## 3. Opciones de solución

### Opción 1: crear un sistema nuevo

```mermaid
flowchart LR
    RRHH([RRHH]) -->|registra ingreso| WEB
    AREAS([Logística · TI · Capacitación · Flota · Acreditación · Jefes de Proyecto]) <-->|ven y cierran sus tareas| WEB

    subgraph NUEVO["Plataforma nueva de ingresos"]
        WEB[Aplicación web] --> REG["Motor de reglas: plantillas de tareas, plazos y dependencias"]
        WEB --> DB[("Base de datos: ingresos, tareas, eventos")]
        REG --> NOTI["Notificaciones, recordatorios y escalamiento"]
        DB --> DASH["Panel visual y métricas"]
    end

    NOTI --> CANAL([Correo / Teams])
    WEB <-.->|integración opcional: lee datos del trabajador| ACT[Aplicativo interno actual]
    WEB <-.->|a futuro| SUITE[Suite de Logística]
```

### Opción 2: sumar funciones al sistema actual

```mermaid
flowchart LR
    RRHH([RRHH]) --> ACT
    AREAS([Logística · TI · Capacitación · Flota · Acreditación · Jefes de Proyecto]) <--> ACT

    subgraph ACT["Aplicativo interno actual"]
        EXI[Registro de trabajadores existente]
        N1["NUEVO: checklist por área con plazos y dependencias"]
        N2["NUEVO: notificaciones y escalamiento"]
        N3["NUEVO: bitácora de eventos"]
        N4["NUEVO: panel de estado y métricas"]
        EXI --> N1 --> N2
        N1 --> N3 --> N4
    end

    N2 --> CANAL([Correo / Teams])

    classDef nuevo fill:#fff4d6,stroke:#b7791f,color:#5f370e
    class N1,N2,N3,N4 nuevo
```

### Comparación

| Criterio                                                | Opción 1: sistema nuevo                    | Opción 2: extender el actual                         |
| ------------------------------------------------------- | ------------------------------------------ | ---------------------------------------------------- |
| Control del diseño y lo visual                          | Total                                      | Limitado por la tecnología actual                    |
| Velocidad para un piloto                                | Alta, si lo desarrolla un equipo propio    | Depende del equipo dueño del aplicativo              |
| Datos duplicados                                        | Riesgo, salvo que se integre con el actual | No hay; una sola fuente de verdad                    |
| Adopción por las áreas                                  | Requiere sumar otra herramienta            | Usan algo que ya conocen                             |
| Costo de mantención                                     | Un sistema más que mantener                | Se suma al mantenimiento existente                   |
| Riesgo técnico                                          | Bajo, porque se parte de cero              | Depende del estado del código y de quién lo mantiene |
| Escalabilidad hacia otros procesos (egresos, traslados) | Alta                                       | Media                                                |

**Camino intermedio posible:** partir con la Opción 1 como **piloto en un proyecto**, leyendo datos del aplicativo actual. Si funciona, se decide si se queda como sistema propio o se migra al actual.

---

## 4. Preguntas abiertas

1. ¿Qué hace exactamente **Acreditación** (con cliente o mandante, por proyecto) y cuánto tarda?
2. ¿La **fecha de ingreso (D)** se conoce al aprobar el preocupacional o recién al firmar?
3. ¿Qué tareas **no pueden** empezar antes de la firma del contrato? Por ejemplo, TI quizás no crea cuentas sin contrato.
4. El **aplicativo interno actual**: ¿quién es el dueño, en qué tecnología está y es factible modificarlo?
5. ¿Hay diferencias de checklist **por proyecto** (EPP, herramientas o acreditaciones distintas por mandante)?
6. ¿Por qué canal reciben avisos las áreas hoy: correo, Teams o WhatsApp?
