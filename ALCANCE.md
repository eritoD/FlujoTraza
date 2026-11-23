# Mapa de alcance — Traza Ingresos

> **Alcance cerrado el 23 nov 2026.** ⚠️ Los plazos siguen **sin medir**: están escritos como fórmula (`F+n`), no como número real.
> Relacionado: [MAPA-PROYECTO.md](MAPA-PROYECTO.md) (flujo visual) · [VALIDACION-AREAS.md](VALIDACION-AREAS.md) (sesiones de medición).

---

## Ficha de alcance (para mostrar al equipo)

| Pregunta | Respuesta |
|---|---|
| ¿Qué es? | Gestor del ingreso de técnicos: tareas con dependencias, solicitudes de bodega, acreditación, avisos y métricas |
| ¿Dónde empieza? | **Firma del contrato** (RRHH da el alta) |
| ¿Dónde termina? | **Técnico operativo** (camioneta, celular y herramientas entregados) |
| ¿Quién lo opera? | **RRHH · Bodega · Jefatura · Acreditación** (4 roles) |
| ¿Quién queda fuera de la app? | Capacitación · TI · Flota: ejecutan y **avisan por correo a RRHH**, que registra el cierre |
| ¿Cómo son los plazos? | Anclados a la **fecha de firma** (`F+n`), pendientes de medir |
| ¿Qué NO hace? | Nómina, contrato electrónico, compras/ERP, flota externa, egresos y traslados, Suite integrada |

---

## 1. Alcance en una mirada

```mermaid
flowchart LR
    subgraph ANTES["ANTES (fuera del sistema)"]
        POST["Postulación y examen preocupacional"]
        CONTRATO["Firma de contrato<br/>(disparador)"]
    end

    POST --> CONTRATO

    subgraph SIS["TRAZA INGRESOS — alcance cerrado"]
        ALTA["RRHH: alta del caso<br/>+ registra cierres por correo"]
        TAREAS["15 tareas con ancla F+n<br/>(plazos SIN MEDIR)"]
        SOLIC["Bodega: EPP · Suite · herramientas"]
        ACRED["Acreditación: trámite mandante"]
        AVISOS["Avisos y semáforos"]
        PANEL["Panel y métricas"]
        ALTA --> TAREAS --> SOLIC --> AVISOS --> PANEL
        ALTA --> ACRED --> AVISOS
    end

    CONTRATO --> ALTA
    JEF["Jefatura: consulta y recibe avisos"] --> PANEL
    EXT["Capacitación · TI · Flota<br/>(fuera de la app)"] -->|"aviso por correo"| ALTA
    PANEL --> FIN["Técnico operativo<br/>(fin del sistema)"]

    subgraph FUERA["FUERA DE ALCANCE"]
        F1["Nómina y pago"]
        F2["Contrato electrónico"]
        F3["Compras / ERP"]
        F4["Gestión de flota externa"]
        F5["Egresos y traslados"]
    end

    FIN -.->|"futuro"| FUT["Suite integrada<br/>notificaciones automáticas"]
```

---

## 2. Las 4 capas de alcance

| Capa | Qué es | Estado | Ejemplos |
|---|---|---|---|
| **A · Ya demostrado** | Existe y funciona con datos de ejemplo | ✅ Hecho | 2 vistas operativas, 6 pantallas, 15 tareas, 54 solicitudes, 106 pruebas |
| **B · Alcance MVP** | Lo que el sistema debe hacer en el piloto | ✅ Definido | Alta por RRHH, bodega, acreditación, jefatura, registro de cierres por correo, persistencia |
| **C · Zona gris** | Consecuencias de las decisiones | ✅ Cerrada (AL-07, AL-08) | Ancla `fechaFirma` y registro de cierres externos por RRHH |
| **D · Explícitamente fuera** | No lo hace este sistema | ✅ Decidido | Nómina, contrato electrónico, compras, flota externa, egresos, ejecución de Cap/TI/Flota |

---

## 3. Entradas y salidas de la frontera

| | Qué es | Origen / destino | Estado |
|---|---|---|---|
| **Entrada 1** | Firma de contrato — **disparador** | RRHH | Sin digitalizar |
| **Entrada 2** | Ficha: técnico, Día D, proyecto, cargo, tallas | RRHH la registra al dar el alta | A diseñar |
| **Entrada 3** | Avisos de cierre de Cap / TI / Flota | Correo → RRHH lo registra | ✅ Decidido (AL-08) |
| **Entrada 4** | Catálogo, dotación y tallas | Logística | Inventado en el mock; falta el real |
| **Entrada 5** | Stock y órdenes de compra | Logística / ERP | No existe; ¿manual o integrado? |
| **Entrada 6** | Calendario de feriados | — | Falta definir fuente |
| **Salida 1** | Estado por técnico y semáforo | Jefatura | ✅ en prototipo |
| **Salida 2** | Solicitudes para bodega | Bodega | ✅ en prototipo; ¿exportar a Suite? (futuro) |
| **Salida 3** | Trámite de acreditación | Acreditación | Parcial: hoy es solo una tarea, falta vista |
| **Salida 4** | Avisos y escalamiento | Jefatura / RRHH | Solo en pantalla; canal por definir (Fase 3) |
| **Salida 5** | Métricas de tiempo por área | Jefatura / dirección | ⚠️ Simuladas: no reportar como reales |

---

## 4. Los 5 ejes de alcance (cerrados)

| Eje | Decisión | Consecuencia operativa |
|---|---|---|
| **1. Temporal** | Firma → operativo | No hay pre-aviso: se pierde anticipación; plazos re-anclados a `F` |
| **2. De actores** | RRHH, Bodega, Jefatura, Acreditación | Cap/TI/Flota avisan por correo; RRHH registra el cierre |
| **3. De proceso** | 15 tareas + solicitudes + acreditación | Faltan 2 pantallas nuevas: alta (RRHH) y vista de acreditación |
| **4. De datos** | `fechaFirma` pasa a ser dato principal; `diaD` se conoce al firmar | Hay que medir `M` (días hábiles entre firma y D) |
| **5. De integración** | Ninguna en el MVP | Correo es el canal de las áreas externas; Suite y ERP quedan para después |

---

## 5. Estado de los plazos

| Nivel | Qué significa | Estado actual |
|---|---|---|
| 🟢 **Propuesto** | Lo pusimos nosotros para modelar el flujo | 15 de 15 tareas (expresadas con la fórmula `F+(M+n)`) |
| 🟡 **Validado** | El área dueña confirmó el plazo | 0 |
| 🔵 **Medido** | Existe histórico real | 0 |

### Modelo de anclas (decisión AL-07)

- `F` = fecha de firma del contrato. Es el **disparador** y el ancla de todos los plazos.
- `D` = Día D. **Se conoce siempre al firmar** (decisión confirmada).
- `M = díasHábiles(F, D)` — distancia entre firma e ingreso. **Es el único número que falta medir primero.**
- Cada tarea tiene un offset propio `n` desde `F`. Su plazo es `sumarHabiles(F, n)`.

Los offsets heredados del prototipo estaban en `D+n`. Se traducen como `F+(M+n)`:

| Si antes era… | Ahora es… | Significado |
|---|---|---|
| `D−3` | `F+(M−3)` | tarea pre-ingreso |
| `D−1` | `F+(M−1)` | tarea pre-ingreso, justo antes del D |
| `D` | `F+M` | el mismo Día D |
| `D+5` | `F+(M+5)` | primera semana en terreno |

🔴 **Restricción crítica:** para que las tareas `D−3` y `D−1` sigan existiendo antes del ingreso, hace falta que **`M ≥ 3` días hábiles**. Si al medir RRHH resulta `M < 3`, esas 5 tareas pre-ingreso no caben y hay que rediseñar el checklist. Por eso medir `M` es el primer paso de la Fase 0.

### Cómo medir M (planilla lista para RRHH)

Abrir **[`MEDICION-M.xlsx`](MEDICION-M.xlsx)**. Tiene tres pestañas:
- **Medir M:** RRHH completa 5–10 pares (fecha de firma, Día D) en celdas azules. Calcula días corridos, `M` en días hábiles y un veredicto automático. El valor a usar es **M mínimo** (celda B26).
- **Plazos propuestos:** al escribir `M`, convierte las 15 fórmulas `F+(M+n)` en días hábiles desde la firma. Sirve para la reunión con cada área.
- **Feriados:** se cargan las fechas que se descuentan; si se deja vacía, `M` se calcula solo con lunes a viernes.

La fila de ejemplo está marcada como tal y debe reemplazarse. Regla de conteo: se cuentan los días hábiles **posteriores** a la firma hasta el ingreso inclusive, igual que `domain/fechas.ts`.

---

## 6. Quién participa en cada etapa

**E** = ejecuta en la app · **F** = ejecuta fuera y avisa por correo · **R** = recibe información · **—** = no participa

| Área | Inicio (firma F) | Pre-ingreso | Inducción (D) | Equipamiento | Operativo |
|---|---|---|---|---|---|
| RRHH | **E** (alta) | **E** (registra cierres avisados) | **E** (registra cierres) | **E** (registra cierres) | — |
| Jefatura | **R** | **R** | **R** | **R** | **E** (recibe técnico) |
| Bodega | **P** (solicitudes) | **E** (EPP, Suite) | — | **E** (herramientas) | — |
| Acreditación | **P** | por medir | por medir | por medir | **E** (cierre del trámite) |
| Capacitación | **F** (agenda) | — | **F** (cursos y CAEM) | — | — |
| TI | **F** | **F** (cuenta y correo) | — | **F** (celular) | — |
| Flota | **F** (reserva) | — | — | **F** (camioneta) | — |

---

## 7. Registro de decisiones de alcance

| ID | Eje | Decisión | Consecuencia |
|---|---|---|---|
| AL-01 | Inicio | Arranca con **contrato firmado** | No hay pre-aviso en el sistema |
| AL-02 | Fin | Termina en **técnico operativo** | Egresos y traslados fuera |
| AL-03 | Usuarios | **Bodega, RRHH, Jefatura, Acreditación** | Cap/TI/Flota ejecutan fuera |
| AL-04 | Ancla de plazos | **Re-anclar a fecha de firma** (`F+n`) | Requiere medir `M` primero |
| AL-05 | Cierres externos | **Aviso por correo a RRHH**, RRHH lo registra | RRHH necesita una acción "registrar cierre" |
| AL-06 | Día D | **Se conoce siempre al firmar** | Se guarda como dato junto a `F` |

---

## 8. Plantilla de las 15 tareas (forma del flujo, plazos por medir)

Esta tabla es el **flujo completo** con la nueva ancla. La columna "Plazo" es una fórmula, no una medición. Se rellena en las sesiones con las áreas.

| # | Tarea | Área | Plazo propuesto (`n` desde F) | Depende de | Quién cierra | Medido |
|---|---|---|---|---|---|---|
| 1 | Firma de contrato | RRHH | `F+0` (disparador) | — | RRHH (alta del caso) | ⬜ |
| 2 | Confirma asignación y Día D | Proyectos | `F+(M−3)` | — | Jefatura | ⬜ |
| 3 | Agenda de cursos | Capacitación | `F+(M−3)` | — | Correo → RRHH | ⬜ |
| 4 | Cuenta y correo | TI | `F+(M−1)` | firma | Correo → RRHH | ⬜ |
| 5 | EPP por talla | Logística | `F+(M−1)` | — | Bodega | ⬜ |
| 6 | Reserva de camioneta | Flota | `F+(M+2)` | — | Correo → RRHH | ⬜ |
| 7 | Curso ACHS | Capacitación | `F+(M+1)` | — | Correo → RRHH | ⬜ |
| 8 | CAEM online | Capacitación | `F+(M+2)` | — | Correo → RRHH | ⬜ |
| 9 | Inducción Fácil | Capacitación | `F+(M+3)` | — | Correo → RRHH | ⬜ |
| 10 | CAEM práctico | Capacitación | `F+(M+4)` | EPP (5) + CAEM online (8) | Correo → RRHH | ⬜ |
| 11 | Cuenta Suite | Logística | `F+M` | cuenta TI (4) | Bodega | ⬜ |
| 12 | Acreditación ante mandante | Acreditación | `F+(M+5)` | por medir | Acreditación (app) | ⬜ |
| 13 | Entrega de herramientas | Logística | `F+(M+5)` | CAEM práctico (10) | Bodega | ⬜ |
| 14 | Entrega de celular | TI | `F+(M+5)` | CAEM práctico (10) | Correo → RRHH | ⬜ |
| 15 | Entrega de camioneta | Flota | `F+(M+5)` | CAEM práctico (10) + reserva (6) | Correo → RRHH | ⬜ |

**Dependencias críticas que se conservan:**
- `firma (1) → cuenta TI (4) → Suite (11)`
- `EPP (5) → CAEM práctico (10)` ← la regla de seguridad, la más importante
- `CAEM práctico (10) → herramientas (13), celular (14), camioneta (15)`
- `reserva (6) → camioneta (15)`

> Si al medir `M` resulta menor a 3, las filas 2, 3, 4 y 5 se reubican. Ese es el primer ajuste que haremos con RRHH.

---

## 9. Cambios pendientes en el prototipo (cuando se mida)

| Archivo | Cambio |
|---|---|
| `domain/types.ts` | Agregar `fechaFirma` a `Ingreso`; `TareaDef` lleva `ancla: "firma"` y `offset` |
| `domain/fechas.ts` | Calcular plazos desde `fechaFirma`; exponer `M` |
| `domain/constantes.ts` | Revisar los 15 offsets con las áreas |
| `app/SesionContext.tsx` + `rutas.tsx` | Pasar de 2 a 4 roles (RRHH y Acreditación) |
| `features/` | Pantalla de alta (RRHH), registro de cierres por correo y vista de acreditación |
| `ARQUITECTURA.md §11` | Recalcular números de referencia y sus pruebas |

---

> **Estado actual:** alcance cerrado, flujo dibujado, plazos aún no medidos. Lo único que falta para arrancar la medición es el número `M` (días hábiles entre firma e ingreso) y confirmar la regla de EPP antes del CAEM práctico con Capacitación y Bodega.
