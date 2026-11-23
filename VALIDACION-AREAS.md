# Fase 0 — Validación con las áreas

> ⚠️ **Antes de usar esta guía:** los plazos de abajo son **hipótesis de partida, no días medidos**. El propósito de las sesiones no es confirmarlos "porque ya están en el sistema", sino **definirlos con el área**.
>
> ✅ **Alcance cerrado (`ALCANCE.md`):** arranca con **contrato firmado**, termina en **operativo** y lo operan **Bodega, RRHH, Jefatura y Acreditación**. Plazos anclados a la fecha de firma (`F+n`); Cap/TI/Flota avisan por correo a RRHH, que registra el cierre. Falta medir `M` (días entre firma y D) y los 15 plazos.
>
> Objetivo: definir o corregir los **16 supuestos** que hoy sostiene el prototipo antes de escribir backend.
> Duración estimada: 7 sesiones de 30–45 min + 1 cierre de 60 min.
> Resultado esperado: el registro de decisiones de la sección 5 completo y firmado por cada área.
> Relacionado: [MAPA-PROYECTO.md](MAPA-PROYECTO.md) §6 y §7.

---

## 1. Cómo correr las sesiones

Para cada área, en este orden:

1. **Mostrar (5 min).** Abrir la app en modo mock y enseñar la pantalla del area (o, si no tiene vista, la matriz de jefatura filtrada por su área). Ver es mucho más eficiente que describir.
2. **Confirmar los supuestos (15 min).** Leer en voz alta la tabla "Lo que hoy asume el sistema" y marcar ✅ o ❌. Si es ❌, anotar el valor correcto.
3. **Hacer las preguntas abiertas (15 min).** Las de esta guía, no genéricas.
4. **Cerrar (5 min).** Leer la decisión registrada y pedir confirmación verbal. Nombrar un dueño por supuesto corregido.

**Regla del arquitecto:** si un área dice "eso no es así", **no se discute en la reunión**: se anota el valor correcto, se registra quién lo dijo y se sigue. La discusión de diseño va después, con el dato ya confirmado.

**Señal de alarma (red flag):** cuando la respuesta contradice una dependencia. Por ejemplo, si Capacitación dice que el CAEM práctico no espera al EPP, se cae el aviso crítico `epp_en_riesgo_caem` y hay que rediseñar la regla. Esas respuestas se marcan con 🔴 y van al cierre.

---

## 2. Registro de supuestos (trazabilidad al código)

| ID | Supuesto | Archivo que cambia si se corrige |
|---|---|---|
| SUP-01 | Los plazos son días **hábiles** (lun–vie) y no se descuentan feriados | `frontend/src/domain/fechas.ts` · `Contexto.feriados` |
| SUP-02 | Hay 3 proyectos, 3 cargos y 7 cohortes de ingreso | `frontend/src/services/mock/maestros.ts:42-49, 95-103` |
| SUP-03 | Un responsable fijo por área y proyecto (Jorge Muñoz / Camila Vera en bodega) | `maestros.ts:25-69` |
| SUP-04 | La fecha de corte de referencia es 12 nov 2026 | `maestros.ts:21` (`HOY_MOCK`) |
| SUP-05 | RRHH: contrato con plazo D−3; pre-aviso mínimo 3 días hábiles | `frontend/src/domain/constantes.ts:40, 114` |
| SUP-06 | Proyectos: confirma asignación y Día D con plazo D−3 | `constantes.ts:41` |
| SUP-07 | Capacitación: agenda D−3, ACHS D+1, CAEM online D+2, Fácil D+3, CAEM práctico D+4 (depende de EPP y CAEM online) | `constantes.ts:42-46` |
| SUP-08 | Logística: EPP D−1, Suite D (depende de cuenta TI), Herramientas D+5 (depende de CAEM práctico) | `constantes.ts:47-49` |
| SUP-09 | Una solicitud por (grupo, proyecto, tipo) y entrega por técnico | `frontend/src/domain/solicitudes.ts` · `generarLogistica.ts:136+` |
| SUP-10 | Catálogo de 15 ítems, dotación por cargo/proyecto, tallas de calzado 38–45 y ropa S–XL | `maestros.ts:126-176` |
| SUP-11 | La cuenta Suite no controla stock y su plazo es el Día D | `constantes.ts:138` · `maestros.ts:144` |
| SUP-12 | TI: cuenta y correo D−1 (depende de contrato), celular D+5 (depende de CAEM práctico) | `constantes.ts:50-51` |
| SUP-13 | Flota: reserva D+2, entrega D+5 (depende de CAEM práctico y reserva) | `constantes.ts:52-53` |
| SUP-14 | Acreditación: trámite único con plazo D+5 y sin dependencias | `constantes.ts:54` |
| SUP-15 | Umbrales de avisos: por vencer ≤ 1 día, sin tomar ≥ 2 días, falta stock crítico ≤ 2 días | `constantes.ts:117-119` |
| SUP-16 | Metas: cumplimiento ≥ 90%, riesgo ≥ 75%, días a operativo 5 (meta) y 10 (máximo) | `constantes.ts:108-114` |

> ⚠️ Si se corrige cualquier offset de `TAREAS` (SUP-05 a SUP-14), cambian los estados derivados y por tanto los **números de referencia** de `frontend/ARQUITECTURA.md §11`. Las pruebas con cifras fijas habrá que recalcularlas en ese momento. Es trabajo de Fase 0, no una sorpresa de Fase 1.

---

## 3. Guías por área

### 3.1 RRHH · 30 min · dueño sugerido: Daniela Rojas (ejemplo)

**Antes de la reunión:** completar la planilla **[`MEDICION-M.xlsx`](MEDICION-M.xlsx)** con 5–10 contratos recientes. Traer impresa la celda B26 (M mínimo) y el veredicto. Es el único dato que desbloquea los 15 plazos.

**Lo que hoy asume el sistema**

| Supuesto | Valor actual | ✅ / ❌ | Valor correcto |
|---|---|---|---|
| Disparador (ya decidido) | **Firma de contrato** — RRHH da el alta | | |
| Ancla (ya decidida, AL-04) | Todos los plazos desde `F` como `F+n` | | |
| Día D (ya decidido, AL-06) | Se conoce siempre al firmar | | |
| **M = días hábiles entre F y D** | **Sin medir** ← primer dato a obtener | | |
| Datos disponibles al alta | Técnico, Día D, proyecto, cargo, tallas | | |

**Preguntas**
1. ¿Cuántos días hábiles pasan normalmente entre la firma y el ingreso? (un rango sirve: 2–5) → **medir `M`**
2. ¿La firma y la definición del Día D ocurren el mismo día? (ya respondido: sí) → confirmar que no hay excepciones
3. ¿Qué datos existen sí o sí al momento del alta? ¿Las tallas quién las carga?
4. Confirmar que asignación (`M−3`), agenda (`M−3`), cuenta TI (`M−1`) y EPP (`M−1`) ocurren **antes del ingreso** → exige `M ≥ 3`
5. ¿Se registra el motivo cuando un técnico desiste? (hoy existe "Desiste antes de la firma de contrato", aunque con el nuevo alcance ya no aplicaría igual)

🔴 **Red flag:** si al medir resulta `M < 3`, las 5 tareas pre-ingreso no caben y hay que rediseñar el checklist. Medir `M` es el primer paso de la Fase 0: las 15 tareas están escritas como `F+(M+n)` y todas dependen de ese número.

---

### 3.2 Proyectos / Jefatura · 30 min

**Lo que hoy asume el sistema**

| Supuesto | Valor actual | ✅ / ❌ | Valor correcto |
|---|---|---|---|
| SUP-06 Confirma asignación y Día D | D−3 | | |
| SUP-02 Proyectos | FTTH Región Norte, Mantención HFC Centro, Instalaciones Hogar Sur | | |
| SUP-03 Jefes por proyecto | Carolina Méndez / Rodrigo Salazar / Patricia Olguín | | |
| SUP-15 Avisos | Llegan a la jefatura cuando hay atraso, sin tomar o falta de stock | | |

**Preguntas**
1. ¿Quién confirma la asignación y el Día D, y en qué momento?
2. ¿Cómo recibe hoy la información: correo, Teams o reunión?
3. ¿Los nombres y proyectos son correctos? ¿Faltan proyectos?
4. ¿El checklist cambia según el mandante o el proyecto? **(pregunta abierta 5)**
5. ¿Qué información quieres ver primero al abrir el panel: los riesgos, los operativos o los pendientes?

---

### 3.3 Capacitación · 45 min · dueño sugerido: Marcela Fuentes (ejemplo)

**Lo que hoy asume el sistema**

| Supuesto | Valor actual | ✅ / ❌ | Valor correcto |
|---|---|---|---|
| SUP-07 Agenda de cursos | D−3 | | |
| SUP-07 Curso ACHS | D+1 | | |
| SUP-07 CAEM online | D+2 | | |
| SUP-07 Inducción Fácil | D+3 | | |
| SUP-07 CAEM práctico | D+4, depende de EPP y CAEM online | | |
| SUP-16 Meta de cumplimiento | ≥ 90% | | |

**Preguntas**
1. ¿La secuencia online → práctico es obligatoria? ¿Cuánto margen necesitas entre ambos?
2. ¿El EPP es realmente requisito para el práctico, o solo para entrar a terreno? 🔴
3. ¿Los cursos pueden agendarse antes de la firma del contrato?
4. ¿La "persona a cargo del técnico" es un rol formal con nombre, o es informal?
5. ¿Se aprueba el CAEM práctico en el sistema o solo en una planilla? ¿Quién lo registra?

**Dato a tener en cuenta:** hoy Capacitación marca 89% de cumplimiento con 6 tareas por vencer. Es de las áreas mejor evaluadas; conviene preguntar qué están haciendo bien antes de cambiar algo.

---

### 3.4 Logística / Bodega · 45 min · dueño sugerido: Jorge Muñoz + Camila Vera

Esta es la sesión más importante: es el área con más supuestos inventados y peor cumplimiento (61%, 6 vencidas).

**Lo que hoy asume el sistema**

| Supuesto | Valor actual | ✅ / ❌ | Valor correcto |
|---|---|---|---|
| SUP-08 EPP por talla | D−1 | | |
| SUP-08 Cuenta Suite | Día D, espera a TI | | |
| SUP-08 Entrega de herramientas | D+5, espera a CAEM práctico | | |
| SUP-09 Agrupación | Una solicitud por grupo + proyecto + tipo | | |
| SUP-09 Entrega | Por técnico, con entregas parciales | | |
| SUP-10 Catálogo | 15 ítems (7 EPP, 7 herramientas, 1 cuenta) | | |
| SUP-10 Dotación | Base para todos + extras por cargo y proyecto | | |
| SUP-10 Tallas | Calzado 38–45, ropa S–XL | | |
| SUP-11 Cuenta Suite | No controla stock | | |
| SUP-16 Meta de cumplimiento | ≥ 90% | | |

**Preguntas**
1. ¿La lista real de EPP y herramientas es esta? Necesito el listado oficial con cantidades por cargo. (Traer planilla.)
2. ¿Qué tallas manejen realmente? ¿Hay XXL, calzado 46+, guantes por talla?
3. ¿Agrupar por grupo + proyecto + tipo funciona en la bodega, o prefieren una solicitud por técnico? 🔴
4. ¿Las entregas parciales son reales? ¿Quién firma la recepción?
5. **¿La cuenta Suite la crea bodega o TI?** Hoy el modelo dice que bodega la "entrega" pero espera a que TI cree la cuenta. 🔴
6. ¿El faltante se declara por ítem + talla o por toda la solicitud? ¿Quién decide comprar?
7. ¿Cómo se registran hoy las existencias y las órdenes de compra en curso? ¿Hay sistema o es Excel?
8. ¿El plazo de herramientas D+5 es realista?

---

### 3.5 TI · 30 min · dueño sugerido: Felipe Contreras (ejemplo)

**Lo que hoy asume el sistema**

| Supuesto | Valor actual | ✅ / ❌ | Valor correcto |
|---|---|---|---|
| SUP-12 Cuenta y correo | D−1, depende del contrato firmado | | |
| SUP-12 Entrega de celular | D+5, depende del CAEM práctico | | |
| SUP-11 Suite | La habilita la cuenta TI | | |

**Preguntas**
1. ¿Se puede crear la cuenta sin contrato firmado? 🔴
2. ¿Quién crea la cuenta Suite: TI o bodega? (cruzar con respuesta de Logística)
3. ¿El celular depende del CAEM práctico o se entrega el Día D?
4. ¿Hay más tareas de TI que debamos incluir (VPN, credenciales, equipos)?

---

### 3.6 Flota · 30 min · dueño sugerido: Ricardo Soto / Andrés Pizarro (ejemplo)

**Lo que hoy asume el sistema**

| Supuesto | Valor actual | ✅ / ❌ | Valor correcto |
|---|---|---|---|
| SUP-13 Reserva de camioneta | D+2 | | |
| SUP-13 Entrega de camioneta | D+5, depende de CAEM práctico y reserva | | |
| SUP-03 Responsables | Ricardo Soto (FTTH) / Andrés Pizarro (resto) | | |

**Preguntas**
1. ¿La reserva se hace con 2 días de anticipación o antes?
2. ¿La entrega depende de que el técnico tenga CAEM práctico aprobado? 🔴
3. ¿Se usa un sistema externo de flota del que habría que leer datos?
4. ¿Cómo se registra la entrega: quién recibe y con qué documento?

---

### 3.7 Acreditación · 30 min · dueño sugerido: Paula Herrera (ejemplo)

Es el área con menos información y peor cumplimiento (55%). La sesión sirve para **descubrir el proceso**, no solo validarlo.

**Lo que hoy asume el sistema**

| Supuesto | Valor actual | ✅ / ❌ | Valor correcto |
|---|---|---|---|
| SUP-14 Acreditación ante mandante | D+5, sin dependencias | | |
| SUP-03 Responsable | Paula Herrera | | |

**Preguntas**
1. ¿Qué es exactamente lo que se acredita y ante quién? **(pregunta abierta 1)**
2. ¿Cuánto tarda y qué pasos tiene?
3. ¿Depende de otra área (contrato, EPP, cuenta, cursos)? 🔴
4. ¿El plazo es D+5 o está definido por cada mandante?
5. ¿Se registra en algún sistema hoy?
6. ✅ **Nuevo:** Acreditación tendrá **vista propia en la app**. ¿Qué debe poder hacer ahí: Ver sus casos, marcar el trámite en curso, adjuntar comprobante, cerrarlo con fecha?
7. ✅ **Nuevo:** ¿El trámite termina antes de que el técnico sea operativo, o es independiente? (afecta a AL-02)

---

### 3.8 Sesión transversal · 60 min · cierre

Preguntas que afectan a todos y que no se resuelven en una sesión individual:

| # | Pregunta | Decisión requerida |
|---|---|---|
| 1 | ¿Qué hace Acreditación y cuánto tarda? | Dueño y plazo real (SUP-14) |
| 2 | 🔴 ¿Cuál es `M` (días hábiles entre firma e ingreso)? | Único número que falta para convertir las 15 fórmulas `F+(M+n)` en plazos reales |
| 3 | ¿Qué tareas no empiezan antes de la firma? | Regla de activación por tarea |
| 4 | ¿Quién es dueño del aplicativo interno, en qué tecnología está y es modificado? | Opción 1 (sistema nuevo) vs. Opción 2 (extender) |
| 5 | ¿Hay diferencias de checklist por proyecto / mandante? | Plantillas de dotación y tareas (SUP-10) |
| 6 | ¿Por qué canal reciben avisos las áreas hoy: correo, Teams o WhatsApp? | Diseño de notificaciones (Fase 3) |
| 7 | ¿Dónde se obtiene el calendario de feriados? | Implementación de `Contexto.feriados` (SUP-01) |
| 8 | ✅ ¿Quién registra los cierres de Capacitación, TI y Flota? | **AL-08 resuelta**: avisan por correo a RRHH y RRHH lo registra |

---

## 4. Criterios de salida de la Fase 0

La fase termina cuando:

- [ ] Los 16 supuestos tienen ✅ (confirmado) o ❌ (corregido con valor nuevo y dueño).
- [ ] Las 6 preguntas abiertas originales y las 2 adicionales tienen respuesta.
- [ ] Toda respuesta 🔴 tiene una decisión: se mantiene la regla, se cambia o se delega.
- [ ] El registro de decisiones de la sección 5 está completo.
- [ ] Si cambió un offset: `constantes.ts` actualizado y los números de referencia de `ARQUITECTURA.md §11` recalculados (con sus pruebas).
- [ ] Hay un acuerdo explícito sobre la brecha #1 (backend propio vs. extender el aplicativo actual).

**No termina la fase si:** "más o menos está bien". Eso no es una decisión.

---

## 5. Registro de decisiones (rellenar en las sesiones)

| ID | Área | Supuesto | ¿Confirmado? | Valor / decisión | Dueño | Fecha | Estado |
|---|---|---|---|---|---|---|---|
| SUP-01 | Todas | Días hábiles sin feriados | | | | | ⬜ |
| SUP-02 | Proyectos | 3 proyectos, 3 cargos, 7 cohortes | | | | | ⬜ |
| SUP-03 | Todas | Responsables por área/proyecto | | | | | ⬜ |
| SUP-04 | Todas | Corte 12 nov 2026 | | | | | ⬜ |
| SUP-05 | RRHH | Contrato D−3, preaviso ≥ 3 | | | | | ⬜ |
| SUP-06 | Proyectos | Asignación D−3 | | | | | ⬜ |
| SUP-07 | Capacitación | 5 cursos y sus plazos | | | | | ⬜ |
| SUP-08 | Logística | EPP D−1, Suite D, Herr D+5 | | | | | ⬜ |
| SUP-09 | Logística | Agrupación y entrega por técnico | | | | | ⬜ |
| SUP-10 | Logística | Catálogo, dotación y tallas | | | | | ⬜ |
| SUP-11 | Logística / TI | Suite sin stock, plazo D | | | | | ⬜ |
| SUP-12 | TI | Cuenta D−1, celular D+5 | | | | | ⬜ |
| SUP-13 | Flota | Reserva D+2, entrega D+5 | | | | | ⬜ |
| SUP-14 | Acreditación | Trámite único D+5 | | | | | ⬜ |
| SUP-15 | Todas | Umbrales de avisos | | | | | ⬜ |
| SUP-16 | Todas | Metas de cumplimiento y días | | | | | ⬜ |
| PREG-01..08 | Transversal | Preguntas de la 3.8 | | | | | ⬜ |

Estado: ⬜ pendiente · ✅ confirmado · ✏️ corregido · 🔴 requiere rediseño.

---

## 6. Siguiente paso después de esta fase

Con el registro completo se decide el arranque de la Fase 1 (backend). La implementación ya está especificada: 17 endpoints en `frontend/ARQUITECTURA.md §7.2` y el contrato de tipos en `frontend/src/domain/types.ts`. No habrá que inventar la API, solo los datos verdaderos.
