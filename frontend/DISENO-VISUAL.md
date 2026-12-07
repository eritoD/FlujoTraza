# Traza Ingresos — Rediseño visual (tema oscuro "CRM Dashboard")

Especificación para rediseñar **solo la presentación** del frontend siguiendo la imagen de referencia
(`referencia.png`, panel CRM oscuro: fondo azul marino, barra lateral, tarjetas KPI con degradado
rosa→morado y cian→azul — re-valorados a una paleta formal azul/petróleo en la revisión 2, §1.0 —, curvas suaves con punto brillante y burbuja degradada, donas, anillo grueso
magenta, barras con degradado, líneas de grilla finas, botones píldora).

Este documento **reemplaza la sección 12 de `ARQUITECTURA.md`** en lo visual (ya no rige "sin
sombras, sin gradientes, sin íconos decorativos"). Todo lo demás de `ARQUITECTURA.md` sigue vigente:
CSS plano con tokens en `src/styles/tokens.css` + `base.css` + `prototipo.css` + CSS Modules,
**gráficos SVG escritos a mano, sin bibliotecas de gráficos**, sin dependencias nuevas, ningún color
literal fuera de `tokens.css`.

---

## 0. Decisiones clave

| Tema | Decisión |
|---|---|
| Tema | **Oscuro forzado.** Un solo bloque `:root` en `tokens.css` con `color-scheme: dark`. Se eliminan el bloque `@media (prefers-color-scheme: dark)` y `:root[data-theme="dark"]` (nadie usa `data-theme`). No hay variante clara: la referencia es oscura y mantener dos temas duplica la verificación de contraste. |
| Nombres de tokens | **Se conservan todos** (`--bg`, `--surface`, `--accent`, `--good-ink`, `--st1`…): los componentes siguen funcionando sin cambios. Solo cambian valores y se agregan tokens nuevos. |
| Contraste | Texto normal ≥ 4.5:1 y texto grande / objetos gráficos ≥ 3:1 (WCAG AA). Los neones de la referencia (#e070e0, #20e0d0) **no llevan texto blanco encima**: los fondos con texto usan versiones más profundas del mismo degradado (`--grad-rosa-a/b`, `--grad-cian-a/b`). Valores verificados en §1.4. |
| Layout | Barra lateral izquierda fija (248 px) + columna de contenido. Bajo 900 px la barra lateral pasa a barra superior pegajosa (sin menú hamburguesa, sin JS nuevo). |
| Gráficos | SVG a mano con ayudas compartidas nuevas en `src/components/graficos/` (curva monótona suave, área bajo curva, arco de dona, `<defs>` con degradados y filtro de brillo, burbuja, punto brillante, leyenda de series). |
| Textos | No cambian. Únicas piezas de texto nuevas, de pura navegación: encabezados de sección de la barra lateral "Vista" y "Secciones" (ver §2) y la palabra "técnicos" bajo el total de la dona (§3.2). |

---

## 1. Tokens de diseño

### 1.0 Paleta formal (revisión 2)

Tras la primera versión (neones rosa/magenta/cian), la paleta se re-valoró a una solución **formal tipo
banca / BI**: base casi negra azulada y neutra, acento azul zafiro, secundario petróleo/teal apagado,
semáforo desaturado, degradados sutiles dentro de la misma familia de tono y **sin brillos**: tarjetas
planas con borde de 1 px y sombra oscura suave. Layout y formas de gráficos no cambian.

| Rol | Valor |
|---|---|
| Fondo / superficie / superficie-2 / lateral | #0b1018 / #121925 / #18212f / #0e141e |
| Líneas / líneas fuertes | #243042 / #33425a |
| Texto / texto-2 / atenuado | #e8edf4 / #b4bfcd / #8b97a8 |
| Primario (zafiro) / tinta / suave | #3b6fc4 / #8fb4ec / #1a2a44 |
| Secundario (petróleo) | #3f9a9c; degradado #134e55 → #1d6b72 |
| KPI héroe primario | degradado #1e3a6e → #2b5aa8 |
| Bueno / aviso / crítico | #4fa679 / #c9963a / #cc6155 (tintas #7fc49d / #ddb366 / #e08a80) |
| Series de gráfico | principal #6f9fe0 (sólida), secundaria #5fa8a6 (punteada) |
| Rampa de estados | #d6dde9 → #aec0da → #84a2d0 → #5885c7 → #396ab5 → #2b5493 (pasos de ~10 L*; texto de segmento oscuro en st1–st4, blanco en st5–st6); cancelado #8a919b |

**Nombres heredados re-valorados** (no se renombraron para no tocar componentes): `--c-rosa` = teal
apagado, `--c-morado` = azul acero, `--c-magenta`/`--c-violeta` = azules profundos del anillo,
`--grad-rosa*` = azul marino → zafiro, `--grad-cian*` = petróleo, `--brillo-rosa`/`--brillo-cian` =
reflejo interior de 1 px (ya no son halos), `--fondo-halo` = transparent. Además se quitaron los
`drop-shadow`/`blur` literales de `resumen.module.css`, `prototipo.css` (`.legend .sw`, `.goal`,
`.chip::before`, `.state i::after`), `logistica.module.css` (`.etapa::before`) y el filtro de
`PuntoBrillo`; los encabezados de sección de la barra lateral usan `--muted` y el ítem activo lleva
`--banda-activa` azul con un filo de 3 px en `--accent`.

### 1.1 `tokens.css` completo

```css
/* Tokens del tema oscuro "CRM Dashboard" — paleta formal (DISENO-VISUAL.md §1). Tema oscuro forzado.
   Los nombres se conservan; solo cambian valores. Varios nombres heredados (--c-rosa, --grad-rosa,
   --c-cian, --c-magenta…) ya no describen su tono: se re-valoraron a azules/petróleo sobrios (ver §1.2).
   Único lugar con colores literales. */
:root {
  color-scheme: dark;

  /* superficies y texto: casi negro azulado, neutro */
  --bg: #0b1018;              /* fondo de página */
  --surface: #121925;         /* tarjetas / paneles */
  --surface-2: #18212f;       /* pistas de barras, hover de fila, filas de grupo, inputs */
  --surface-lateral: #0e141e; /* barra lateral */
  --fg: #e8edf4;
  --fg-2: #b4bfcd;
  --muted: #8b97a8;
  --line: #243042;            /* grilla y separadores */
  --line-strong: #33425a;     /* bordes de inputs y botones */

  /* acento: azul zafiro corporativo */
  --accent: #3b6fc4;
  --accent-ink: #8fb4ec;      /* enlaces y texto de acento */
  --accent-soft: #1a2a44;

  /* semáforo desaturado */
  --good: #4fa679; --good-ink: #7fc49d; --good-soft: #15291f;
  --warn: #c9963a; --warn-ink: #ddb366; --warn-soft: #2e2615;
  --crit: #cc6155; --crit-ink: #e08a80; --crit-soft: #331a1a;

  /* rampa ordinal de estados (avance del ingreso): acero claro → azul zafiro */
  --st1: #d6dde9; --st2: #aec0da; --st3: #84a2d0; --st4: #5885c7; --st5: #396ab5; --st6: #2b5493;
  --st-x: #8a919b;

  /* paleta de gráficos (nombres heredados, valores sobrios) */
  --c-cian: #3f9a9c;     /* petróleo / verde azulado apagado */
  --c-azul: #3b6fc4;     /* zafiro */
  --c-celeste: #6f9fe0;  /* azul serie principal */
  --c-rosa: #5fa8a6;     /* (antes rosa) teal apagado: serie secundaria */
  --c-morado: #5b7fc0;   /* (antes morado) azul acero */
  --c-magenta: #2b5aa8;  /* (antes magenta) azul profundo: anillo */
  --c-violeta: #1e3a6e;  /* (antes violeta) azul marino: anillo */

  /* paradas de degradados con texto encima: blanco >= 4.5:1 en ambas paradas */
  --grad-rosa-a: #1e3a6e; --grad-rosa-b: #2b5aa8;   /* (antes rosa) azul marino → zafiro */
  --grad-cian-a: #134e55; --grad-cian-b: #1d6b72;   /* (antes cian) petróleo */

  /* degradados: misma familia de tono, baja saturación */
  --grad-rosa: linear-gradient(135deg, var(--grad-rosa-a) 0%, var(--grad-rosa-b) 100%);
  --grad-cian: linear-gradient(135deg, var(--grad-cian-a) 0%, var(--grad-cian-b) 100%);
  --grad-boton: linear-gradient(180deg, #2f62b4 0%, #24529c 100%);
  --grad-barra: linear-gradient(180deg, var(--c-celeste) 0%, var(--c-azul) 100%);   /* barras verticales */
  --grad-barra-h: linear-gradient(90deg, var(--c-azul) 0%, var(--c-celeste) 100%);  /* barras horizontales */
  --grad-anillo: linear-gradient(135deg, var(--c-magenta) 0%, var(--c-violeta) 100%);
  --grad-ok: linear-gradient(90deg, #3b7d5b 0%, var(--good) 100%);
  --grad-warn: linear-gradient(90deg, #9a7230 0%, var(--warn) 100%);
  --grad-crit: linear-gradient(90deg, #96443c 0%, var(--crit) 100%);
  --banda-activa: linear-gradient(90deg, rgba(59, 111, 196, .26) 0%, rgba(59, 111, 196, .06) 100%);

  /* series de gráficos */
  --graf-1: var(--c-celeste);   /* serie principal: línea sólida azul */
  --graf-2: var(--c-rosa);      /* serie secundaria: línea punteada teal */
  --graf-3: var(--c-morado);
  --graf-4: var(--c-cian);
  --graf-grid: var(--line);

  /* tinta sobre fondos de color */
  --on-grad: #ffffff;   /* texto sobre --grad-rosa / --grad-cian / --grad-boton */
  --on-neon: #0b1018;   /* texto sobre rellenos medios (segmentos de dona, .mk.vencida) */
  --focus: #8fb4ec;     /* contorno de foco visible */

  /* sombras: planas y oscuras; los "brillos" quedan neutralizados (nombres heredados) */
  --sombra-panel: 0 1px 2px rgba(0, 0, 0, .35), 0 6px 16px rgba(0, 0, 0, .22);
  --sombra-flotante: 0 12px 32px rgba(0, 0, 0, .5);
  --brillo-cian: inset 0 1px 0 rgba(255, 255, 255, .06);
  --brillo-rosa: inset 0 1px 0 rgba(255, 255, 255, .06);

  /* tipografía */
  --font: "IBM Plex Sans", "Segoe UI", system-ui, -apple-system, sans-serif;
  --mono: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, monospace;

  /* radios */
  --r: 10px;
  --r-lg: 16px;
  --r-pill: 999px;
  --scrim: rgba(4, 7, 12, .66);
  --fondo-halo: transparent;                /* sin halo de fondo */
  --velo-claro: rgba(255, 255, 255, .05);   /* círculo decorativo de las tarjetas KPI héroe */

  /* medidas de layout */
  --ancho-lateral: 248px;
  --alto-barra-movil: 116px;   /* alto aproximado de la barra superior bajo 900 px */
}
```

### 1.2 Tabla viejo → nuevo

| Token | Claro original | Neón (rev. 1) | Formal (rev. 2, vigente) |
|---|---|---|---|
| `--bg` | #f3f5f8 | #131729 | #0b1018 |
| `--surface` | #ffffff | #1b2036 | #121925 |
| `--surface-2` | #f8f9fb | #242a45 | #18212f |
| `--surface-lateral` | — | #181c31 | #0e141e |
| `--fg` | #141c26 | #f3f5fb | #e8edf4 |
| `--fg-2` | #485464 | #b8bfd9 | #b4bfcd |
| `--muted` | #758192 | #8f97b6 | #8b97a8 |
| `--line` / `--line-strong` | #dde2e9 / #c5ccd6 | #282f4c / #3a4268 | #243042 / #33425a |
| `--accent` / `-ink` / `-soft` | #1f5aa6 / #184a8a / #e7eef8 | #b46cf0 / #d6a8ff / #33285a | #3b6fc4 / #8fb4ec / #1a2a44 |
| `--good` / `-ink` / `-soft` | #0ca30c / #0b6b1f / #e2f3e4 | #2fe6b0 / #5ff0c8 / #173c45 | #4fa679 / #7fc49d / #15291f |
| `--warn` / `-ink` / `-soft` | #fab219 / #855700 / #fcefd0 | #ffb84d / #ffd06b / #3d3320 | #c9963a / #ddb366 / #2e2615 |
| `--crit` / `-ink` / `-soft` | #d03b3b / #a52a2a / #fbe2e2 | #ff5577 / #ff8fa8 / #45233a | #cc6155 / #e08a80 / #331a1a |
| `--st1`…`--st6` | azules #86b6ef…#0d366b | #8b7bff…#4ff0a8 | #d6dde9, #aec0da, #84a2d0, #5885c7, #396ab5, #2b5493 |
| `--st-x` | #a3abb6 | #727a9c | #6f7a8c |
| `--c-cian` / `--c-azul` / `--c-celeste` | — | #22e0d0 / #4080f0 / #5cc8ff | #3f9a9c / #3b6fc4 / #6f9fe0 |
| `--c-rosa` / `--c-morado` | — | #e070e0 / #a070f0 | #5fa8a6 / #5b7fc0 |
| `--c-magenta` / `--c-violeta` | — | #e01fd0 / #b020f0 | #2b5aa8 / #1e3a6e |
| `--grad-rosa-a/b` | — | #b03fc8 / #7b4fe0 | #1e3a6e / #2b5aa8 |
| `--grad-cian-a/b` | — | #087c7a / #2a5fd6 | #134e55 / #1d6b72 |
| `--grad-boton` | — | rosa → morado | #2f62b4 → #24529c |
| `--on-neon` / `--focus` | — | #10142a / #7fdcff | #0b1018 / #8fb4ec |
| `--brillo-*` | — | halos 14–16 px | `inset 0 1px 0 rgba(255,255,255,.06)` |
| `--fondo-halo` | — | rgba(160,112,240,.08) | transparent |
| `--scrim` | rgba(10,16,24,.38) | rgba(6,8,20,.62) | rgba(4,7,12,.66) |

### 1.3 Reglas de uso del color

- **Texto blanco solo sobre** `--grad-rosa`, `--grad-cian`, `--grad-boton` (paradas profundas).
- Sobre rellenos medios (segmentos de dona, `.mk.vencida`, badges sólidos) el texto es `--on-neon`.
- `--c-*` son para trazos, rellenos de gráficos y decoración; nunca texto pequeño sobre ellos salvo `--on-neon`.
- Semáforo: verde apagado (`--good`), ocre (`--warn`), rojo ladrillo (`--crit`). Las píldoras de estado usan fondo `*-soft` + texto `*-ink`.
- Selección y navegación activa: `--banda-activa` azul + filo `--accent`. Acción primaria: `--grad-boton`.
- Sin brillos ni halos: profundidad solo con `--sombra-panel` / `--sombra-flotante` y bordes de 1 px.

### 1.4 Contraste verificado (WCAG 2.1, fórmula de luminancia relativa)

| Par | Ratio |
|---|---|
| `--fg` sobre `--bg` / `--surface` / `--surface-2` / `--surface-lateral` | 16.2 / 15.0 / 13.8 / 15.7 |
| `--fg-2` sobre `--surface` | 9.5 |
| `--muted` sobre `--bg` / `--surface` / `--surface-2` / `--surface-lateral` | 6.4 / 6.0 / 5.5 / 6.2 |
| `--accent-ink` sobre `--surface` / `--accent-soft` | 8.3 / 6.8 |
| `--good-ink` / `--warn-ink` / `--crit-ink` sobre `--surface` | 8.6 / 9.0 / 6.8 |
| `--good-ink`/`--good-soft`; `--warn-ink`/`--warn-soft`; `--crit-ink`/`--crit-soft` | 7.5; 7.6; 6.2 |
| Blanco sobre `--grad-rosa-a` / `-b` | 11.1 / 6.7 |
| Blanco sobre `--grad-cian-a` / `-b` | 9.3 / 6.2 |
| Blanco sobre `--grad-boton` (#2f62b4 / #24529c) | 6.0 / 7.6 |
| Blanco sobre `--accent` | 4.9 |
| `--on-neon` sobre `--st1`…`--st6` (texto de la dona) | 11.0, 8.8, 7.2, 6.0, 5.2, 4.8 |
| `--on-neon` sobre `--st-x` | 4.4 (texto grande/negrita) |
| `--st1`…`--st6` sobre `--surface` (objeto gráfico, mínimo 3:1) | 10.2, 8.2, 6.7, 5.6, 4.8, 4.4 |
| `--on-neon` sobre `--crit` (`.mk.vencida`) | 4.9 |
| `--graf-1` / `--graf-2` sobre `--surface` | 6.5 / 6.4 |

---

## 2. Layout: barra lateral + contenido (`AppShell`)

### 2.1 Estructura nueva (`src/app/AppShell.tsx`)

Se conserva toda la lógica (rol según ruta, `cambiarVista`, `Operando como`, `IndicadorAvisos`, estados
de carga, `SlotPestanas`, export `Pestanas` con la **misma firma**). Cambia solo el marcado:

```tsx
<div className={css.app}>
  <aside className={css.lateral} aria-label="Navegación principal">
    <div className={css.marca}>
      <b>Ingresos de técnicos</b>
      <span>{BAJADA[rol]}</span>
    </div>

    <section className={css.seccion}>
      <h2 className={css.seccionTitulo}>{/* ícono svg decorativo aria-hidden */}Vista</h2>
      <div className={css.vista} role="group" aria-label="Vista">
        {/* los dos mismos <button aria-pressed> de hoy */}
      </div>
    </section>

    <section className={css.seccion}>
      <h2 className={css.seccionTitulo}>{/* ícono */}Secciones</h2>
      <div ref={setSlot} className={css.slot} />   {/* aquí caen las <Pestanas> vía portal */}
    </section>

    {rol === "logistica" && personasLogistica.length ? (
      <section className={css.seccion}>
        <label className={css.operando}>Operando como <select …/></label>   {/* mismo control */}
      </section>
    ) : null}
  </aside>

  <div className={css.contenido}>
    <header className={css.barra}>
      <div className="meta">
        {ctx ? <span>Corte: {fmtLargo(ctx.hoy)}</span> : null}
        {ctx?.datosDeEjemplo ? <span className="tag">Datos de ejemplo</span> : null}
      </div>
      {rol === "jefatura" && ctx ? <IndicadorAvisos /> : null}
    </header>
    <SlotPestanas.Provider value={slot}>{/* mismo contenido de hoy (EstadoCarga / Suspense / Outlet) */}</SlotPestanas.Provider>
  </div>
</div>
```

- `JefaturaLayout` y `LogisticaLayout` **no cambian**: siguen usando `<Pestanas>`; el portal ahora apunta a la barra lateral.
- `IndicadorAvisos` queda a la derecha de la barra de contenido, de modo que su desplegable (`right: 0; top: 100%`) sigue abriendo hacia abajo-izquierda sin desbordar.
- `header.top` / `.top-row` / `.brand` de `prototipo.css` dejan de usarse; se pueden borrar (dueño: paquete A).

### 2.2 Mapeo de la navegación

| Hoy | En la barra lateral |
|---|---|
| Marca "Ingresos de técnicos" + bajada | Arriba, `b` 18 px/700 `--fg`, bajada 12 px `--muted` |
| Selector "Vista" (Jefatura de proyecto / Logística / Bodega) | Sección **VISTA**: dos ítems verticales (botones `aria-pressed`) |
| Pestañas Jefatura (Resumen, Seguimiento por área, Grupos de ingreso) | Sección **SECCIONES**: `nav.tabs` vertical, ítem activo con banda morada y muesca |
| Pestañas Logística (Bandeja, Catastro) | Igual, en la misma sección |
| "Operando como" (solo Logística) | Sección propia bajo Secciones, `select` a todo el ancho |
| Corte, "Datos de ejemplo", Avisos de Logística | Barra superior de la columna de contenido (`css.barra`) |
| Ruta `/jefatura/solicitudes/:id` | No dibuja pestañas: la sección Secciones queda vacía; se oculta con `.slot:empty` → `display:none` sobre su `section` (usar `:has(.slot:empty)`) |

### 2.3 Estilos (`AppShell.module.css` + `prototipo.css`)

- `.app`: `display:grid; grid-template-columns: var(--ancho-lateral) minmax(0,1fr); min-height:100dvh`.
- `.lateral`: `position:sticky; top:0; height:100dvh; overflow-y:auto; background:var(--surface-lateral); display:flex; flex-direction:column; gap:22px; padding:28px 0 24px; z-index:20`. Sin borde; separación por color.
- `.seccion + .seccion`: `border-top:1px solid var(--line); padding-top:18px`.
- `.seccionTitulo`: `margin:0 24px 8px; font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:.08em; color:var(--c-rosa); display:flex; gap:10px; align-items:center` (ícono 16 px, `stroke: currentColor`).
- Ítems (botones de `.vista` y `nav.tabs a` dentro de `.lateral`): `display:block; width:100%; text-align:left; padding:10px 24px 10px 34px; border:0; background:none; color:var(--fg-2); font-size:13.5px; position:relative; text-decoration:none`. Hover: `color:var(--fg)`.
- Activo (`[aria-pressed="true"]`, `[aria-current="page"]`): `background:var(--banda-activa); color:var(--fg); font-weight:600`, y muesca `::before { content:""; position:absolute; left:0; top:50%; transform:translateY(-50%); border-block:10px solid transparent; border-left:10px solid var(--c-morado); }`.
- `nav.tabs` dentro de `.lateral` (regla en `prototipo.css`): `flex-direction:column; gap:2px; overflow:visible`; quitar `border-bottom` de los enlaces.
- `.contenido`: `min-width:0`. `.barra`: `display:flex; justify-content:flex-end; align-items:center; gap:16px; padding:16px 24px 0; flex-wrap:wrap`.
- `.wrap` (base.css): `max-width:1400px; padding-inline:max(24px, env(safe-area-inset-*))`.
- `body`: `background: radial-gradient(900px 500px at 0% 0%, rgba(160,112,240,.08), transparent 60%), var(--bg)` (el literal va como token `--fondo-halo` si se prefiere; si no, dejarlo solo en `var(--bg)`). `body::before` (zona segura) usa `--surface-lateral`.

### 2.4 Responsive

| Ancho | Comportamiento |
|---|---|
| > 1000 px | Lateral 248 px + contenido. Rejillas `g-3-2`/`g-2` a dos columnas. |
| ≤ 1000 px | Rejillas a una columna (como hoy). Lateral sigue visible. |
| ≤ 900 px | `.app` a una columna. `.lateral` pasa a barra superior: `position:sticky; top:env(safe-area-inset-top); height:auto; flex-direction:row; flex-wrap:wrap; align-items:center; gap:8px 16px; padding:10px 16px; overflow:visible`. Títulos de sección ocultos visualmente (clase de solo lectores, siguen accesibles). `.vista` pasa a control segmentado en píldora horizontal (activo con `--grad-boton`, texto `--on-grad`). `nav.tabs` horizontal con `overflow-x:auto`; activo con subrayado de 3 px `--c-rosa` en vez de banda+muesca. `.operando` en línea. `.barra` de contenido no pegajosa, `padding:12px 16px 0`. KPI a dos columnas. |
| ≤ 560 px | KPI a una columna; botones de vista con `padding:0 10px; font-size:12.5px`. |

Sin desplazamiento horizontal de página; tablas anchas siguen desplazándose dentro de su contenedor.

---

## 3. Especificación por componente

Convención: "Dueño" = paquete (§4). "Invariantes de prueba" = cadenas que `src/**/__tests__` verifican y que **no pueden romperse**.

### 3.1 Componentes y clases globales (paquete A, `prototipo.css` / `base.css`)

| Clase / componente | Hoy | Nuevo |
|---|---|---|
| `.panel` (Panel.tsx) | `prototipo.css:39` superficie blanca, borde 1 px, radio 8 | `background:var(--surface); border:1px solid var(--line); border-radius:var(--r-lg); box-shadow:var(--sombra-panel)` |
| `.panel-h` / `h2` / `p` | 15 px/600 | padding `20px 22px 0`; `h2` 15 px **700** `--fg`; `p` 12.5 px `--muted`. `.panel-b` padding `16px 22px 22px` |
| `section.view`, `.grid` | gap 16 | gap 20 |
| `.btn` (Boton.tsx) | rectángulo con borde | píldora: `border-radius:var(--r-pill); background:var(--surface-2); border:1px solid var(--line-strong); color:var(--fg)`; hover `border-color:var(--accent); color:var(--accent-ink)` |
| `.btn.primario` | fondo `--accent` | `background:var(--grad-boton); border:0; color:var(--on-grad); box-shadow:var(--brillo-rosa)`; hover `filter:brightness(1.08)`; deshabilitado `opacity:.5` |
| `.btn.link` | azul | `color:var(--accent-ink)` |
| `.field select/input`, textarea | blanco | `background:var(--surface-2); border:1px solid var(--line-strong); color:var(--fg); border-radius:var(--r)`; placeholder `--muted` |
| `.filters` | | igual; `.field label` `--muted` |
| `.tag` | borde gris | píldora `border-radius:var(--r-pill); border-color:var(--line-strong)` |
| `.chip` (Chip.tsx, SemaforoIngreso, MarcaFaltaStock) | píldora clara | píldora `*-soft` + `*-ink`, `font-weight:600`, punto `::before` con `box-shadow:0 0 6px currentColor` (estilo badges "-20% / +33%") |
| `.state i` (EstadoIngreso.tsx) | cuadrado 8 px | círculo 8 px con `box-shadow:0 0 6px` del mismo color (el color sigue llegando por `style.background = var(--stX)`) |
| `.avance .bar` (BarraAvance.tsx) | barra acento | pista `--surface-2`, sin borde, radio píldora, alto 6 px; relleno `background:var(--grad-barra-h)` |
| `.minstack` (TablaGrupos) | 12 px | alto 10 px, radio píldora, gap 2 px (colores de la rampa nueva vía inline existente) |
| `table`, `th`, `td` | | `th` `background:var(--surface)` `--muted`; bordes `--line`; hover de fila `--surface-2` |
| `.mk.*` (MarcaTarea.tsx) | | `ok`: `--good-soft`/`--good-ink`; `tarde`: `--warn-soft`/`--warn-ink`; `porvencer`: borde 1.5 px `--warn`; **`vencida`: `background:var(--crit); color:var(--on-neon)`** (quita el literal `#fff`, `prototipo.css:134`); `pendiente`: borde `--line-strong`; `bloqueada`: borde punteado; radio 6 px |
| `.hc .cnt.*` (CalorVencidas) | | píldoras `*-soft`/`*-ink`, radio píldora, `font-weight:600` |
| `.steps` (Recorrido, PasosSolicitud) | borde superior 3 px | barra superior como `::before` de 4 px radio píldora: `--line` por defecto; `.done` y `.cur` con `var(--grad-barra-h)`; `.cur` además `box-shadow:var(--brillo-cian)` en el `::before` |
| `.matrix` | | `.sticky-col` y `thead th` con `background:var(--surface)`; `tr.group td` y `tr.vrow th` `--surface-2` |
| `aside.drawer` (Drawer.tsx) | borde izquierdo | `background:var(--surface); border-left:0; box-shadow:var(--sombra-flotante); border-radius:var(--r-lg) 0 0 var(--r-lg)` |
| `#tip` (Tooltip.tsx) | fondo `--fg` | `background:var(--grad-rosa); color:var(--on-grad); border-radius:var(--r); box-shadow:var(--sombra-flotante), var(--brillo-rosa); font-weight:500` (quita `rgba(0,0,0,.18)` literal) |
| `.toast` (Toast.tsx) | | igual que `#tip`, radio píldora |
| `.scrim` | | `var(--scrim)` + `backdrop-filter: blur(2px)` |
| Foco (`base.css`) | outline `--accent` | `outline:2px solid var(--focus); outline-offset:2px` en todas las reglas `:focus-visible` (incluidas las duplicadas en `prototipo.css:17` y los módulos que usen `var(--accent)` para foco) |
| `svg.chart` (base de gráficos) | | `text` `fill:var(--muted)` 11 px; `.lbl` `fill:var(--fg-2)` 600 12 px; `.grid` `stroke:var(--graf-grid)`; `.ref` `stroke:var(--fg-2); stroke-dasharray:4 4; opacity:.7`; `.ref-crit` `stroke:var(--crit)`; `.hit` igual; nuevas `.burbuja-txt` `fill:var(--on-grad); font-weight:600; font-size:11.5px` y `.leyenda-series` (ver 3.8) |
| Barras de desplazamiento | | `html { scrollbar-color: var(--line-strong) transparent; }` |
| `index.html` | | `<meta name="color-scheme" content="dark">` y `<meta name="theme-color" content="#131729">` |

### 3.2 KPI — `features/jefatura/resumen/Kpis.tsx` (B) + `.kpis/.kpi` en `prototipo.css` (A)

**Hoy:** `Kpis.tsx:4-15`, franja única `.kpis` con 5 celdas separadas por bordes (`prototipo.css:46-53`).

**Nuevo:** 2 tarjetas héroe con degradado + 3 tarjetas "stat pill".

- B (TSX): renderiza primero los héroes y luego el resto, y marca los héroes con un atributo, **sin tocar la clase**:
  ```tsx
  const HEROE: Partial<Record<Kpi["id"], "rosa" | "cian">> = { enProceso: "rosa", operativos: "cian" };
  const orden = [...kpis.filter((k) => HEROE[k.id]), ...kpis.filter((k) => !HEROE[k.id])];
  // <div key className={k.alerta ? "kpi alert" : "kpi"} data-variante={HEROE[k.id]}> … mismos 3 spans …
  ```
- A (CSS):
  - `.kpis { display:grid; grid-template-columns: 1.3fr 1.3fr 1fr 1fr 1fr; gap:20px; background:none; border:0; }`.
  - `.kpi { background:var(--surface); border:1px solid var(--line); border-radius:var(--r-lg); padding:18px 20px; box-shadow:var(--sombra-panel); border-left:1px solid var(--line); position:relative; overflow:hidden; }` (anular reglas de borde actuales, incluidas las de 900 px).
  - `.kpi[data-variante] { border:0; color:var(--on-grad); padding:22px 24px; }`, `[data-variante="rosa"] { background:var(--grad-rosa); box-shadow:var(--brillo-rosa); }`, `[data-variante="cian"] { background:var(--grad-cian); box-shadow:var(--brillo-cian); }`; `.k-l` 14 px/500, `.k-v` 36 px/700, `.k-s` 12.5 px, los tres en `--on-grad` (opacidad .9 en `.k-l`/`.k-s`). Decoración `::after`: círculo de 140 px, `background:rgba(255,255,255,.10)` (token `--velo-claro` si se quiere), anclado abajo-derecha, `pointer-events:none`. El texto queda en la mitad superior-izquierda (paradas `-a`, contraste ≥ 4.8).
  - Stat pills: `.kpi:not([data-variante])` con `::before` decorativo: círculo 34 px con `var(--grad-rosa)` (o `--grad-cian` alternando con `:nth-child`), arriba a la derecha. `.k-v` 26 px/700 `--fg`; `.k-l` `--fg-2`; `.k-s` `--muted`.
  - `.kpi.alert .k-v { color:var(--crit-ink) }`; `.kpi.alert .k-s` como badge: `display:inline-block; justify-self:start; padding:1px 8px; border-radius:var(--r-pill); background:var(--crit-soft); color:var(--crit-ink); font-weight:600`.
  - ≤ 900 px: `grid-template-columns: repeat(2, minmax(0,1fr))`, el último KPI `grid-column: 1 / -1`. ≤ 560 px: una columna.
- **Invariantes de prueba:** texto contiguo `etiqueta|valor|bajada` (no insertar elementos con texto entre los tres spans; íconos solo por CSS); exactamente un `class="kpi alert"` (la clase debe ser **exactamente** `kpi alert`, por eso la variante va en `data-variante`).

### 3.3 Días hábiles hasta quedar operativo — `GraficoDias.tsx` (B)

**Hoy:** `GraficoDias.tsx:33-99`. SVG 560×230, barras redondeadas `path.bar` por grupo (l. 65-68), etiqueta de valor `.lbl`, eje X con fecha y `op.`, líneas `.ref` (meta D+5) y `.ref-crit` (máximo D+10), `rect.hit` con `data-tip` por grupo.

**Nuevo:** gráfico de líneas suaves como "Tickets Created vs Tickets Solved":

- Se mantienen `W, H, L, RT, T, B`, `maximoEje`, `textoGrupo` (exportadas, sin cambios), el eje Y cada 2, las posiciones `cx = L + bw*i + bw/2`, los textos del eje X, "en curso", las dos líneas de referencia con sus textos y los `rect.hit`.
- `const ids = useIdsGraficos();` y `<DefsGraficos ids={ids} />` como primer hijo del `<svg>`.
- **Serie Promedio** (sólida, `--graf-1`):
  - `const tramosProm = tramos(filas, (r, i) => r.promedio == null ? null : { x: cx(i), y: y(r.promedio) });`
  - Por tramo: `<path d={areaBajo(t, y(0))} fill={urlId(ids.area)} />` y luego `<path className={css.serie1} d={caminoSuave(t)} />` (`fill:none; stroke:var(--graf-1); stroke-width:2.5; stroke-linecap:round; stroke-linejoin:round`).
  - Puntos: `<circle r={3} className={css.puntoSerie1} />` (`fill:var(--surface); stroke:var(--graf-1); stroke-width:2`) y su `.lbl` con `fmtDecimal(r.promedio)` en `y - 10`.
- **Serie Máximo** (punteada, `--graf-2`): mismos tramos con `r.maximo`; área opcional con `urlId(ids.areaRosa)` dibujada **antes** que la del promedio (capas translúcidas); trazo `stroke:var(--graf-2); stroke-width:2; stroke-dasharray:0.5 5; stroke-linecap:round`. Sin etiquetas de valor (el valor está en el tooltip).
- **Destacado:** el grupo con mayor promedio recibe `<PuntoBrillo x y ids />` y `<BurbujaGrafico x y texto={fmtDecimal(max)} ids xMin={L} xMax={W - RT} />`; ese punto **no** dibuja su `.lbl` (el texto ya está en la burbuja). Con un solo grupo se dibuja solo punto + burbuja (sin trazo).
- Grilla `.grid` fina; la línea base `stroke="var(--line-strong)"` pasa a `className="grid"`.
- Leyenda: en `ResumenPage`, `Panel` con `acciones={<LeyendaSeries series={[{ texto: "Promedio", color: "var(--graf-1)" }, { texto: "Máximo", color: "var(--graf-2)", trazo: "punteada" }]} />}`.
- `role="img"` y `aria-label` se conservan.
- **Invariantes de prueba:** contiene "Meta D+5" y "Máximo D+10"; `class="hit"` aparece exactamente `filas.length` veces (no usar la clase `hit` en nada más); vacío → "Sin técnicos para los filtros elegidos."; exports `GraficoDias`, `maximoEje`, `textoGrupo`.

### 3.4 Dónde están los técnicos — `BarraEstados.tsx` (B)

**Hoy:** `BarraEstados.tsx:30-61`, barra apilada `.stack` de divs con `flex:n` y `background:var(--stX)` inline (l. 40, 47), leyenda `.legend` de 7 botones con `.sw` (l. 53).

**Nuevo:** dona como "Tickets By Type" + leyenda a la derecha.

- Contenedor `<div className={css.estados}>` (grid `minmax(160px, 200px) minmax(0,1fr)`, gap 24, `align-items:center`; ≤ 560 px una columna con la dona centrada).
- SVG `viewBox="0 0 200 200"`, `className="chart"`, `role="img"`, `aria-label` con la distribución (p. ej. `conDatos.map(c => textoSegmento(c, base.length)).join(", ")`).
- `<DefsGraficos ids />`. Pista: círculo `r=77` `stroke:var(--surface-2)` `stroke-width:30` `fill:none`.
- Segmentos: ángulos acumulados sobre `base.length`, separación 0.025 rad, `rExt=92`, `rInt=62`:
  `<path className={css.segmento} d={arcoAnillo(100,100,92,62,a0,a1)} style={{ fill: \`var(${c.estado.colorVar})\` }} data-tip={textoSegmento(c, base.length)} data-estado={c.estado.id} onClick={() => onElegir(c.estado.id)} />`.
  Hover: `filter: brightness(1.15) drop-shadow(0 0 6px currentColor)`; `cursor:pointer`.
- Etiqueta de porcentaje en segmentos con ≥ 6 %: `<text>` en `puntoPolar(100,100,77,(a0+a1)/2)` con `Math.round(n/total*100)%`, clase `css.segmentoTxt` (`fill:var(--on-neon); font-weight:700; font-size:10.5px; text-anchor:middle; dominant-baseline:middle; pointer-events:none`).
- Centro: total en `<text>` 28 px/700 `fill:var(--fg)` y debajo "técnicos" 11 px `--muted`.
- Sin datos: solo la pista.
- Leyenda: se conservan los 7 `<button>` de `.legend`. El cuadrado `.sw` pasa a **anillo** (A lo estiliza como `width:14px; height:14px; border-radius:50%; background:transparent; border:3px solid var(--sw, currentColor); box-shadow:0 0 6px var(--sw)`). B cambia el inline a la variable: `style={{ "--sw": \`var(${c.estado.colorVar})\` } as CSSProperties}`. `.legend` en esta vista: una columna (`grid-template-columns:1fr` desde `css.estados .legend` con `:global`).
- `.stack` queda sin uso en esta vista (A puede dejar la regla).
- **Invariantes de prueba:** `data-tip="Operativo: 19 técnicos (51%)"` y `"Equipamiento: 1 técnico (3%)"` presentes; ningún `data-tip` de "Contratado" (n = 0: no dibujar segmento ni texto con data-tip); exactamente 7 `<button` (los segmentos son `<path>`, no botones; el acceso con teclado sigue por la leyenda). Exports `BarraEstados`, `contarEstados`, `textoSegmento`, `ConteoEstado`.

### 3.5 Cumplimiento por área — `CumplimientoAreas.tsx` (B) + `.bars/.track/.fill/.goal` (A)

**Hoy:** `CumplimientoAreas.tsx:38-41`, `.track` con borde y `.fill` con `background: colorNivel(lv)` inline; `.goal` línea punteada.

**Nuevo:** barras horizontales gruesas con degradado según nivel y marcador de meta brillante.

- B: `<div className="fill" data-nivel={lv} style={{ width: \`${s.pct || 0}%\` }} />` (quita `background` inline y el import de `colorNivel`, que de lo contrario rompe `noUnusedLocals`). Resto sin cambios.
- A: `.track { height:10px; background:var(--surface-2); border:0; border-radius:var(--r-pill); }`, `.fill { border-radius:var(--r-pill); }`, `.fill[data-nivel="ok"] { background:var(--grad-ok) }`, `warn → var(--grad-warn)`, `crit → var(--grad-crit)`, `none → var(--line)`; `.goal { top:-5px; bottom:-5px; border-left:2px solid var(--fg); opacity:.75; box-shadow:0 0 6px var(--fg); }`. `.bars .h` `--muted`.
- **Invariantes de prueba:** el span de porcentaje conserva `class="r num…"` con el texto directo (`72%`, `—`); los botones de vencidas conservan `data-area` y el número como texto directo; texto del `data-tip` de `.track` sin cambios.

### 3.6 Cumplimiento del flujo — `ReglasFlujo.tsx` (B) + `.rule/.mini` (A)

**Hoy:** `ReglasFlujo.tsx:25-27`, mini barra con `width` y `background: colorRegla(r)` inline; estilos inline `textAlign` (l. 22, 28).

**Nuevo:** mini **anillo grueso** (estilo "New vs Returned" de la referencia) por regla.

- B: dentro de `<div className="mini" data-tip={textoRegla(r)}>` dibuja
  ```tsx
  <svg viewBox="0 0 36 36" className={css.miniAnillo} aria-hidden="true">
    <circle cx={18} cy={18} r={14} className={css.miniPista} />
    <circle cx={18} cy={18} r={14} pathLength={100} className={css.miniArco} data-nivel={r.nivel}
            strokeDasharray={`${r.pct || 0} 100`} transform="rotate(-90 18 18)" />
  </svg>
  ```
  `miniPista`: `fill:none; stroke:var(--surface-2); stroke-width:6`. `miniArco`: `fill:none; stroke-width:6; stroke-linecap:round`; `[data-nivel="ok"] stroke:var(--good)`, `warn → var(--warn)`, `crit → var(--crit)` + `filter: drop-shadow(0 0 4px …)` del mismo color. Tamaño 34 px. Se elimina `colorRegla` (o se deja si se sigue usando) y los `style={{ textAlign }}` pasan a la clase `r` existente.
- A: `.rule .mini { height:36px; background:none; border:0; overflow:visible; display:flex; align-items:center; justify-content:center; }` (≤ 560 px sigue `display:none`). `.rule` columnas `minmax(0,1fr) 70px 56px 92px`.
- **Invariantes de prueba:** exactamente 6 `class="rule"`; texto `cumple/total` o `—`.

### 3.7 Resto de Jefatura (B, sin cambios de TSX salvo lo indicado)

| Componente | Hoy | Nuevo |
|---|---|---|
| `ResumenPage.tsx:43-53` | `g-3-2`: [Estados \| Días] | `g-3-2`: **[Días \| Estados]** (la curva ancha como en la referencia, la dona angosta) + `acciones` con `LeyendaSeries` en el panel de Días |
| `PendientesResponsable.tsx` | tabla | sin cambios (hereda tabla y `.btn.sm` píldora) |
| `grupos/TablaGrupos.tsx:56-63` | `.minstack`, `BarraAvance` | sin cambios de TSX (hereda rampa nueva y `--grad-barra-h`) |
| `grupos/CalorVencidas.tsx` | `.cnt ok/warn/crit` | sin cambios (píldoras tintadas desde A) |
| `seguimiento/MatrizTareas.tsx`, `LeyendaMarcas.tsx` | `.mk` | sin cambios (A) |
| `ficha/*` | `.steps`, `.dr-*` | sin cambios (A). `ficha.module.css` intacto |
| `JefaturaLayout.tsx`, `FiltrosJefatura.tsx` | | sin cambios. Opcional: envolver `.filters` en tarjeta solo con CSS de A (`.filters` dentro de `.wrap`) |

### 3.8 Ayudas de gráficos compartidas (A crea, B consume) — contrato fijo

Ubicación: `src/components/graficos/`. **B puede escribir contra estas firmas antes de que A termine**; A
debe implementarlas **tal cual** (código de referencia abajo). Estilos de `.burbuja-txt` y
`.leyenda-series` en `prototipo.css` (A).

#### `src/components/graficos/spline.ts`

```ts
export interface Punto { x: number; y: number }

const n = (v: number) => Math.round(v * 100) / 100;

/** Curva cúbica monótona (Fritsch–Carlson): pasa por todos los puntos sin sobrepasarlos. x creciente.
 *  0 puntos → "", 1 → "M", 2 → recta. */
export function caminoSuave(puntos: readonly Punto[]): string {
  const p = puntos;
  if (!p.length) return "";
  if (p.length === 1) return `M${n(p[0].x)},${n(p[0].y)}`;
  if (p.length === 2) return `M${n(p[0].x)},${n(p[0].y)} L${n(p[1].x)},${n(p[1].y)}`;
  const k = p.length;
  const h: number[] = [];
  const d: number[] = [];
  for (let i = 0; i < k - 1; i++) {
    h.push(p[i + 1].x - p[i].x);
    d.push(h[i] === 0 ? 0 : (p[i + 1].y - p[i].y) / h[i]);
  }
  const m: number[] = [d[0]];
  for (let i = 1; i < k - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  m.push(d[k - 2]);
  for (let i = 0; i < k - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  let out = `M${n(p[0].x)},${n(p[0].y)}`;
  for (let i = 0; i < k - 1; i++) {
    const c = h[i] / 3;
    out += ` C${n(p[i].x + c)},${n(p[i].y + m[i] * c)} ${n(p[i + 1].x - c)},${n(p[i + 1].y - m[i + 1] * c)} ${n(p[i + 1].x)},${n(p[i + 1].y)}`;
  }
  return out;
}

/** Área cerrada entre la curva suave y la línea base yBase. Menos de 2 puntos → "". */
export function areaBajo(puntos: readonly Punto[], yBase: number): string {
  if (puntos.length < 2) return "";
  const a = puntos[0];
  const z = puntos[puntos.length - 1];
  return `${caminoSuave(puntos)} L${n(z.x)},${n(yBase)} L${n(a.x)},${n(yBase)} Z`;
}

/** Corta una serie en tramos continuos: cada null (dato faltante) termina el tramo actual. */
export function tramos<T>(items: readonly T[], punto: (item: T, i: number) => Punto | null): Punto[][] {
  const out: Punto[][] = [];
  let actual: Punto[] = [];
  items.forEach((it, i) => {
    const p = punto(it, i);
    if (p) actual.push(p);
    else if (actual.length) { out.push(actual); actual = []; }
  });
  if (actual.length) out.push(actual);
  return out;
}

/** Punto en coordenadas polares: ángulo en radianes, 0 = las 12 en punto, sentido horario. */
export function puntoPolar(cx: number, cy: number, r: number, ang: number): Punto {
  return { x: cx + r * Math.sin(ang), y: cy - r * Math.cos(ang) };
}

/** Segmento de dona entre los ángulos a0 y a1 (radianes, mismo origen que puntoPolar). Admite el círculo completo. */
export function arcoAnillo(cx: number, cy: number, rExt: number, rInt: number, a0: number, a1: number): string {
  const TAU = Math.PI * 2;
  if (a1 - a0 >= TAU - 1e-6) {
    const mid = a0 + Math.PI;
    return `${arcoAnillo(cx, cy, rExt, rInt, a0, mid)} ${arcoAnillo(cx, cy, rExt, rInt, mid, a0 + TAU - 1e-6)}`;
  }
  const g = a1 - a0 > Math.PI ? 1 : 0;
  const o0 = puntoPolar(cx, cy, rExt, a0);
  const o1 = puntoPolar(cx, cy, rExt, a1);
  const i1 = puntoPolar(cx, cy, rInt, a1);
  const i0 = puntoPolar(cx, cy, rInt, a0);
  return `M${n(o0.x)},${n(o0.y)} A${rExt},${rExt} 0 ${g} 1 ${n(o1.x)},${n(o1.y)} L${n(i1.x)},${n(i1.y)} A${rInt},${rInt} 0 ${g} 0 ${n(i0.x)},${n(i0.y)} Z`;
}
```

#### `src/components/graficos/DefsGraficos.tsx`

Ids únicos por gráfico con `useId` (funciona con `renderToStaticMarkup` de las pruebas). Los colores se
leen de tokens con `style.stopColor` (los atributos de presentación no aceptan `var()` de forma fiable).

```tsx
import { useId } from "react";

export interface IdsGraficos {
  area: string;      // degradado vertical --graf-1 (.42) → --c-morado (.02): área bajo la serie principal
  areaRosa: string;  // degradado vertical --graf-2 (.28) → --c-morado (0): área de la serie secundaria
  anillo: string;    // degradado diagonal --c-magenta → --c-violeta
  burbuja: string;   // degradado horizontal --grad-rosa-a → --grad-rosa-b
  brillo: string;    // filtro de brillo (desenfoque + original)
}

export function useIdsGraficos(): IdsGraficos {
  const b = "g" + useId().replace(/[^A-Za-z0-9_-]/g, "");
  return { area: `${b}-area`, areaRosa: `${b}-area-rosa`, anillo: `${b}-anillo`, burbuja: `${b}-burbuja`, brillo: `${b}-brillo` };
}

/** "url(#id)" para fill / stroke / filter. */
export const urlId = (id: string) => `url(#${id})`;

export function DefsGraficos({ ids }: { ids: IdsGraficos }) {
  return (
    <defs>
      <linearGradient id={ids.area} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style={{ stopColor: "var(--graf-1)", stopOpacity: 0.42 }} />
        <stop offset="1" style={{ stopColor: "var(--c-morado)", stopOpacity: 0.02 }} />
      </linearGradient>
      <linearGradient id={ids.areaRosa} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style={{ stopColor: "var(--graf-2)", stopOpacity: 0.28 }} />
        <stop offset="1" style={{ stopColor: "var(--c-morado)", stopOpacity: 0 }} />
      </linearGradient>
      <linearGradient id={ids.anillo} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" style={{ stopColor: "var(--c-magenta)" }} />
        <stop offset="1" style={{ stopColor: "var(--c-violeta)" }} />
      </linearGradient>
      <linearGradient id={ids.burbuja} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" style={{ stopColor: "var(--grad-rosa-a)" }} />
        <stop offset="1" style={{ stopColor: "var(--grad-rosa-b)" }} />
      </linearGradient>
      <filter id={ids.brillo} x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="3" result="b" />
        <feMerge>
          <feMergeNode in="b" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
  );
}
```

#### `src/components/graficos/PuntoBrillo.tsx`

```tsx
import { urlId, type IdsGraficos } from "./DefsGraficos";

/** Punto destacado con halo y brillo (decorativo). */
export function PuntoBrillo({ x, y, ids, r = 4.5, color = "var(--graf-1)" }:
  { x: number; y: number; ids: IdsGraficos; r?: number; color?: string }) {
  return (
    <g aria-hidden="true">
      <circle cx={x} cy={y} r={r * 2.4} style={{ fill: color, opacity: 0.22 }} />
      <circle cx={x} cy={y} r={r} style={{ fill: color, stroke: "var(--surface)", strokeWidth: 2 }} filter={urlId(ids.brillo)} />
    </g>
  );
}
```

#### `src/components/graficos/BurbujaGrafico.tsx`

```tsx
import { urlId, type IdsGraficos } from "./DefsGraficos";

/** Burbuja con degradado rosa→morado y puntero hacia (x, y), estilo "Max = 68". Decorativa: el dato
 *  también debe estar en el data-tip o en el aria-label del gráfico. xMin/xMax evitan que se salga. */
export function BurbujaGrafico({ x, y, texto, ids, xMin = -Infinity, xMax = Infinity }:
  { x: number; y: number; texto: string; ids: IdsGraficos; xMin?: number; xMax?: number }) {
  const w = Math.max(34, Math.round(texto.length * 6.8) + 18);
  const h = 22;
  const cx = Math.min(Math.max(x, xMin + w / 2), xMax - w / 2);
  const top = y - 12 - h;
  return (
    <g aria-hidden="true">
      <rect x={cx - w / 2} y={top} width={w} height={h} rx={6} fill={urlId(ids.burbuja)} />
      <path d={`M${x - 5},${top + h} L${x},${top + h + 6} L${x + 5},${top + h} Z`} fill={urlId(ids.burbuja)} />
      <text x={cx} y={top + 15} textAnchor="middle" className="burbuja-txt">{texto}</text>
    </g>
  );
}
```

#### `src/components/graficos/LeyendaSeries.tsx`

```tsx
export interface SerieLeyenda { texto: string; color: string /* "var(--graf-1)" */; trazo?: "solida" | "punteada" }

/** Leyenda horizontal de series (línea sólida o punteada + texto), para la cabecera de un Panel. */
export function LeyendaSeries({ series }: { series: readonly SerieLeyenda[] }) {
  return (
    <ul className="leyenda-series">
      {series.map((s) => (
        <li key={s.texto}>
          <svg viewBox="0 0 24 6" width="24" height="6" aria-hidden="true">
            <line x1="2" y1="3" x2="22" y2="3" style={{ stroke: s.color }} strokeWidth={2} strokeLinecap="round"
                  strokeDasharray={s.trazo === "punteada" ? "0.5 4" : undefined} />
          </svg>
          {s.texto}
        </li>
      ))}
    </ul>
  );
}
```

CSS (A, `prototipo.css`): `.leyenda-series { display:flex; gap:16px; list-style:none; margin:0; padding:0; font-size:12px; color:var(--muted); align-items:center; } .leyenda-series li { display:inline-flex; gap:8px; align-items:center; }` y `svg.chart .burbuja-txt { fill:var(--on-grad); font-weight:600; font-size:11.5px; }`.

Opcional (A): `src/components/graficos/__tests__/spline.test.ts` con casos de 0/1/2/n puntos, que la curva de una serie monótona no salga del rango [min, max] de y, y que `arcoAnillo` de círculo completo devuelva dos subtrayectos.

### 3.9 Logística y avisos (C)

Logística no tiene gráficos; se adapta al lenguaje visual (tarjetas, píldoras, badges tintados, degradados en lo activo).

| Archivo | Hoy | Nuevo |
|---|---|---|
| `features/avisos/BloqueLogistica.tsx:28-35` + `avisos.module.css:2-6` | 4 indicadores en franja con bordes; alerta con `crit-t` | **Stat pills** como "Messages / Emails": `.indicadores` grid de 4 con gap 12, cada `div` es tarjeta `background:var(--surface-2); border-radius:14px; padding:14px 16px; border:0`, con `::before` decorativo (círculo 30 px `var(--grad-rosa)`; `nth-child(even)` `var(--grad-cian)`). `b` 24 px/700. TSX: `<b className="num" data-alerta={k.alerta && k.valor ? "" : undefined}>`; CSS `b[data-alerta]` como badge: `color:var(--crit-ink); background:var(--crit-soft); border-radius:var(--r-pill); padding:0 10px; justify-self:start`. Quitar reglas de bordes de 900 px; mantener 2 columnas ≤ 900 px. Textos sin cambio |
| `avisos.module.css` `.actividad`, `.listaAvisos`, `.lineas` | separadores | separadores `--line`; `h3` `--c-rosa` 12 px/700 mayúsculas (mismo estilo que encabezados de la barra lateral) |
| `avisos.module.css` `.desplegable` | borde | `background:var(--surface); border:1px solid var(--line); border-radius:var(--r-lg); box-shadow:var(--sombra-flotante)`; ≤ 760 px: `top: calc(var(--alto-barra-movil) + 8px)` en lugar de `130px` |
| `avisos.module.css` `.contador`, `.nuevo` | texto acento | `.contador`: píldora `background:var(--grad-boton); color:var(--on-grad); padding:0 8px; border-radius:var(--r-pill); font-weight:600`. `.nuevo`: `--accent-ink` |
| `IndicadorAvisos.tsx`, `ListaAvisos.tsx`, `LogisticaDelTecnico.tsx` | | sin cambios de TSX |
| `components/logistica/logistica.module.css` `.etapa::before` | cuadrado 8 px | círculo 8 px con `box-shadow:0 0 6px` del mismo color: nueva → `--line-strong`; tomada/en_preparacion → `--accent`; lista/entregada → `--good`; anulada → `--st-x` |
| `components/logistica/logistica.module.css` `.plazoTexto` | | sin cambios (tokens nuevos ya dan neón) |
| `bandeja.module.css` `.cabecera h1` | 20 px/600 | 22 px/700 `--fg` |
| `bandeja.module.css` `.pestanas` | subrayado acento | activo: `color:var(--fg)`, `border-bottom:3px solid var(--c-rosa)` (o `border-image: var(--grad-boton) 1`); `.contador` píldora `--surface-2`; activo `background:var(--grad-boton); color:var(--on-grad)` |
| `bandeja.module.css` `.modalidad` | etiqueta | píldora `border-radius:var(--r-pill)` |
| `bandeja.module.css` `.fila:focus-visible`, `.pestanas a:focus-visible` | `--accent` | `--focus` |
| `catastro.module.css` `.subtotal` | `--surface-2` | igual (`--surface-2`) + `color:var(--fg)` |
| `solicitud.module.css` `.alternar` | segmentado con borde | píldora: contenedor `background:var(--surface-2); border:0; border-radius:var(--r-pill); padding:3px`; botones `border-radius:var(--r-pill); background:transparent`; activo `background:var(--grad-boton); color:var(--on-grad)`; sin separador `+ button` |
| `solicitud.module.css` `.botonGrande` | 44 px | 44 px, `border-radius:var(--r-pill)` (si es `primario` hereda el degradado de A) |
| `solicitud.module.css` `.error` | borde crit | `border:0; background:var(--crit-soft); color:var(--crit-ink); border-radius:var(--r-lg)` |
| `solicitud.module.css` `.dialogo`, `textarea` | | `.dialogo` `border:0; border-radius:var(--r-lg); box-shadow:var(--sombra-flotante)`; `textarea` `background:var(--surface-2)`; foco `--focus` |
| `solicitud.module.css` `.datos` | bordes arriba/abajo | `--line` (sin cambio estructural) |
| `LogisticaLayout.tsx`, páginas `.tsx` | | sin cambios (salvo `BloqueLogistica` arriba) |

---

## 4. Paquetes de trabajo (en paralelo, dueños exclusivos)

Regla: cada archivo tiene un solo dueño; nadie edita archivos de otro paquete. Si se necesita algo
ajeno, se resuelve en archivos propios y se informa en el reporte final.

### Paquete A — Base global, layout y ayudas compartidas

Archivos (exclusivos):

- `src/styles/tokens.css` (reemplazo completo por §1.1)
- `src/styles/base.css`
- `src/styles/prototipo.css`
- `src/app/AppShell.tsx`, `src/app/AppShell.module.css` (§2)
- `src/app/rutas.tsx`, `src/app/App.tsx`, `src/app/NoEncontrado.tsx`, `src/app/SesionContext.tsx` (solo si hace falta; se espera sin cambios)
- `src/components/*.tsx` (fuera de `components/logistica/`): `BarraAvance`, `Boton`, `Campo`, `Chip`, `Drawer`, `EstadoCarga`, `EstadoIngreso`, `MarcaTarea`, `Panel`, `SemaforoIngreso`, `Toast`, `Tooltip`, `Vacio`, `copiar.ts` (se espera que basten cambios de CSS)
- **Nuevos:** `src/components/graficos/spline.ts`, `DefsGraficos.tsx`, `PuntoBrillo.tsx`, `BurbujaGrafico.tsx`, `LeyendaSeries.tsx` (código de §3.8 tal cual) y opcional `src/components/graficos/__tests__/spline.test.ts`
- `index.html` (metas `color-scheme` y `theme-color`)
- `ARQUITECTURA.md`: solo una línea al inicio de §12 que remita a `DISENO-VISUAL.md`

Orden recomendado: (1) crear `src/components/graficos/*` primero, (2) `tokens.css`, (3) `base.css` + `prototipo.css` (§3.1, §3.2 CSS de KPI, §3.4 `.sw`, §3.5 `.track/.fill/.goal`, §3.6 `.rule .mini`, `.leyenda-series`, `.burbuja-txt`), (4) `AppShell`.

### Paquete B — Gráficos y visuales de Jefatura

Archivos (exclusivos): todo `src/features/jefatura/**`. Cambios esperados:

- `resumen/Kpis.tsx` (§3.2)
- `resumen/GraficoDias.tsx` (§3.3)
- `resumen/BarraEstados.tsx` (§3.4)
- `resumen/CumplimientoAreas.tsx` (§3.5)
- `resumen/ReglasFlujo.tsx` (§3.6)
- `resumen/ResumenPage.tsx` (§3.7: orden de la rejilla y leyenda)
- **Nuevo:** `resumen/resumen.module.css` (series, puntos, segmentos de dona, `.estados`, mini anillo)
- Sin cambios esperados: `grupos/**`, `seguimiento/**`, `ficha/**`, `JefaturaLayout.tsx`, `FiltrosJefatura.tsx`, `useFiltrosJefatura.ts`, `useIngresosFiltrados.ts`, `resumen/PendientesResponsable.tsx`, `resumen/__tests__/**` (las pruebas **no se editan**)

### Paquete C — Logística y avisos

Archivos (exclusivos): `src/features/logistica/**`, `src/features/avisos/**`, `src/components/logistica/**`. Cambios esperados:

- `features/avisos/avisos.module.css`, `features/avisos/BloqueLogistica.tsx` (solo `data-alerta`)
- `features/logistica/bandeja/bandeja.module.css`
- `features/logistica/catastro/catastro.module.css`
- `features/logistica/solicitud/solicitud.module.css`
- `components/logistica/logistica.module.css`
- Sin cambios esperados en el resto de `.tsx` ni en `__tests__/**`

### Contratos entre paquetes

| Proveedor → consumidor | Contrato |
|---|---|
| A → B | Módulos y firmas de §3.8: `@/components/graficos/spline` (`Punto`, `caminoSuave`, `areaBajo`, `tramos`, `puntoPolar`, `arcoAnillo`), `@/components/graficos/DefsGraficos` (`IdsGraficos`, `useIdsGraficos`, `urlId`, `DefsGraficos`), `@/components/graficos/PuntoBrillo`, `@/components/graficos/BurbujaGrafico`, `@/components/graficos/LeyendaSeries` (`SerieLeyenda`, `LeyendaSeries`). Exports con nombre, sin barril `index.ts`. |
| A → B | Tokens de §1.1 (nombres exactos), en particular `--graf-1`, `--graf-2`, `--c-*`, `--grad-*`, `--on-neon`, `--on-grad`. |
| A → B | Selectores CSS que A estiliza y B solo alimenta: `.kpi[data-variante="rosa"\|"cian"]`, `.kpi.alert .k-s`; `.legend .sw` con variable `--sw`; `.fill[data-nivel="ok"\|"warn"\|"crit"\|"none"]`; `.rule .mini` como contenedor de 36 px sin fondo; `svg.chart .burbuja-txt`; `.leyenda-series`. |
| A → C | Tokens de §1.1 (incluido `--alto-barra-movil`, `--focus`, `--r-pill`), `.btn.primario` con degradado, `.chip` tintado. El desplegable de avisos sigue anclado a la derecha de su contenedor (A lo ubica en la barra superior de contenido, alineado a la derecha). |
| B ↔ C | Ninguno directo. `BloqueLogistica` (C) se monta en `ResumenPage` (B) sin cambiar su firma ni su posición en el DOM. |

Integración: B y C pueden trabajar desde el inicio; para compilar B necesita los archivos de
`src/components/graficos/` de A (paso 1 de A, código ya fijado aquí). Si B termina antes, puede crear
copias temporales **solo en su rama de trabajo** con el código exacto de §3.8, pero el entregable final
de B no incluye archivos fuera de `src/features/jefatura/**`.

---

## 5. Restricciones y verificación

1. **Solo presentación.** No cambian `src/domain/**`, `src/services/**`, datos, textos visibles (salvo lo listado en §0), rutas, parámetros de URL ni pruebas existentes. Las funciones exportadas usadas por pruebas (`maximoEje`, `textoGrupo`, `contarEstados`, `textoSegmento`, `textoArea`, `textoRegla`, `textoAfectados`…) conservan firma y salida.
2. **Sin bibliotecas de gráficos ni dependencias nuevas.** SVG a mano.
3. **Colores literales solo en `tokens.css`.** En TSX los colores van como `var(--…)` (inline) o por clase. Se eliminan los literales de `prototipo.css` (`#fff` de `.mk.vencida`, `rgba(0,0,0,.18)` de `#tip`).
4. **Accesibilidad.** Cada gráfico conserva `role="img"` + `aria-label`; decoraciones SVG con `aria-hidden="true"`; los elementos clicables de gráficos tienen alternativa con teclado (leyenda de botones en la dona, enlaces/filtros existentes); foco visible `2px solid var(--focus)` en todo lo interactivo, incluida la barra lateral; `aria-pressed` / `aria-current` intactos; contraste según §1.4; `prefers-reduced-motion` respetado (cualquier transición nueva de hover/brillo va dentro de `@media (prefers-reduced-motion: no-preference)`).
5. **Pruebas que fijan marcado** (no romper): `features/jefatura/resumen/__tests__/resumen.test.ts` (ver invariantes en §3.2–3.6), `features/avisos/__tests__/presentacion.test.ts` (textos de indicadores, enlaces con filtros, `aria-expanded="false"`, "N nuevos"), `features/logistica/catastro/__tests__/catastro.test.ts` (`<tbody>` por ítem, textos de botones).
6. Cada paquete termina con `npm run typecheck`, `npm test` y `npm run build` sin errores (ojo con `noUnusedLocals`: quitar imports que queden sin uso, como `colorNivel`).
7. Revisión visual final (coordinador): `npm run dev`, recorrer `/jefatura/resumen`, `/jefatura/seguimiento`, `/jefatura/grupos` (abrir ficha), `/jefatura/solicitudes/:id`, `/logistica/bandeja`, `/logistica/solicitudes/:id`, `/logistica/catastro`, a 1440, 1000, 900, 760 y 390 px.

---

## Revisión 3: tema claro y oscuro

Reemplaza a §0 "Tema oscuro forzado" y a la paleta de §1.0–§1.4 (los valores de esas secciones quedan como
historia). Rige lo pedido en `PLAN-V2.md`, Paquete T.

### R3.1 Decisiones

| Tema | Decisión |
|---|---|
| Temas | **Claro por defecto** en `:root`; **oscuro** en `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) {…} }` y forzado en `:root[data-theme="dark"]`. Ambos bloques oscuros son idénticos (mantenerlos sincronizados). `color-scheme` acorde en cada uno; `index.html` declara `color-scheme: light dark` y `theme-color` por media, y aplica el tema guardado antes del primer pintado. |
| Selector | `src/app/tema.tsx`: `TemaProvider` (lee/guarda `traza.tema` = `"sistema" \| "claro" \| "oscuro"` en localStorage con try/catch; aplica `data-theme="light" \| "dark"` en `<html>`, "sistema" quita el atributo), `useTema()` y `SelectorTema` (radiogroup de 3 botones con íconos, flechas/Inicio/Fin, nombre accesible por opción; estilos `.selector-tema` en `prototipo.css`). **No se montan**: lo hace el orquestador (sugerido: `TemaProvider` envolviendo `<App/>` y `SelectorTema` en la barra lateral, bajo "Operando como", o en `.barra`). |
| Nombres | Mismos nombres de token en ambos temas. Se agregan tokens semánticos nuevos (`--surface-3`, `--btn-primario(-hover)`, `--on-accent`, `--teal(-ink/-soft)`, `--on-crit`, `--on-st1…6`, `--on-st-x`, `--inverso-bg/-fg`, `--sombra-hover`, `--graf-area(-2)`, escala `--t-xs…--t-xl`). Los heredados (`--c-rosa`, `--grad-*`, `--brillo-*`, `--on-grad`, `--on-neon`, `--banda-activa`, `--velo-claro`, `--fondo-halo`) siguen definidos como **alias planos** (sin degradados) para no romper nada; el CSS propio ya no los usa salvo `--on-grad`/`--grad-rosa-a/b` en la burbuja del gráfico. Código nuevo (RRHH, Capacitación): usar solo los semánticos. |
| Marca | Índigo (#4F46E5 claro; #818CF8 como acento/tinta en oscuro, #5B54E6 para rellenos con texto blanco) y secundario teal. Sin degradados: botones, contadores y burbujas son planos. |
| Superficies | Claro: fondo #F6F7F9, paneles blancos con borde #E4E7EC y sombra muy ligera. Oscuro: grafito neutro sin tinte azul (#111214 / #1A1B1E / #222327). La barra lateral es una superficie con filo derecho (no un bloque de color). |
| KPI | Sin degradados. Las dos destacadas (`data-variante="rosa"` / `"cian"`) usan el fondo suave del acento (`--accent-soft` / `--teal-soft`), filo superior de 3 px y cifra en tinta de acento; las otras tres son tarjetas planas sin círculo decorativo. |
| Tablas | Encabezado en mayúsculas 11 px `--muted` peso 600 con filo `--line-strong`; filas de 11 px de relleno vertical; hover y foco de fila en `--surface-2`. |
| Navegación | Ítems de la barra lateral redondeados con margen; activo = `--accent-soft` + tinta `--accent-ink` + filo de 3 px `--accent`. El grupo "Vista" funciona con 2–4 botones: apilado en la barra lateral; bajo 900 px control segmentado en una fila; bajo 560 px grilla 2×2 a todo el ancho. |
| Tooltip y toast | Superficie invertida (`--inverso-bg` / `--inverso-fg`) en ambos temas. |
| Gráficos | Todo color por `var(--…)`: series `--graf-1` (índigo, sólida) y `--graf-2` (teal, punteada), áreas con opacidad `--graf-area(-2)`, grilla `--graf-grid`, referencias `--muted` y `--crit`. Texto de cada segmento de la dona con su `--on-stN`. Barras de cumplimiento y mini anillos con `--good/--warn/--crit` planos. |
| Detalles corregidos | (a) Grupos › "Tareas vencidas por grupo y área": una celda con **0 vencidas** usa la clase `cnt cero` (neutra, `--muted`), aunque el % a tiempo del área sea bajo; el % sigue en el tooltip. (b) Seguimiento: la columna "Técnico" queda fija y opaca con filo y sombra (`border-collapse: separate` en `.matrix` para que el sticky no pierda bordes), las tres filas del encabezado tienen alto fijo y no se solapan, y el título de cada fila de grupo va en `<span class="grupo-fijo">` pegado a la izquierda al desplazar en horizontal. Bajo 560 px la columna fija mide 150–170 px. |

### R3.2 Paleta

| Rol | Tokens | Claro | Oscuro |
|---|---|---|---|
| Fondo de página | `--bg` | #F6F7F9 | #111214 |
| Superficie (paneles, tarjetas) | `--surface` | #FFFFFF | #1A1B1E |
| Superficie 2 (hover, pistas, filas de grupo) | `--surface-2` | #F2F4F7 | #222327 |
| Superficie 3 (control segmentado, pistas de barra) | `--surface-3` | #E8EBF0 | #2B2C31 |
| Barra lateral | `--surface-lateral` | #FFFFFF | #151618 |
| Línea / línea fuerte | `--line` / `--line-strong` | #E4E7EC / #CDD2DA | #2A2C31 / #3D4047 |
| Texto / texto 2 / atenuado | `--fg` / `--fg-2` / `--muted` | #14161B / #434955 / #5F6672 | #ECEDEF / #B5B9C1 / #8E939C |
| Acento (relleno, foco gráfico) | `--accent` | #4F46E5 | #818CF8 |
| Acento tinta / suave | `--accent-ink` / `--accent-soft` | #4338CA / #EEF0FD | #A5B0FB / #25274A |
| Botón primario / hover · texto | `--btn-primario` / `--btn-primario-hover` / `--on-accent` | #4F46E5 / #4338CA / #FFFFFF | #5B54E6 / #6862EC / #FFFFFF |
| Foco | `--focus` | #4F46E5 | #A5B0FB |
| Teal (secundario) / tinta / suave | `--teal` / `--teal-ink` / `--teal-soft` | #108D83 / #0D6E66 / #E6F4F2 | #2EB8AD / #5ED0C6 / #15292A |
| Bueno: relleno / tinta / suave | `--good` / `--good-ink` / `--good-soft` | #238D58 / #17693F / #E7F5EC | #36BC79 / #6DD39E / #14271D |
| Aviso: relleno / tinta / suave | `--warn` / `--warn-ink` / `--warn-soft` | #BE7C0A / #8A4B05 / #FDF2DF | #E09A2E / #EBB860 / #2D2415 |
| Crítico: relleno / tinta / suave · texto sobre relleno | `--crit` / `--crit-ink` / `--crit-soft` / `--on-crit` | #D1322C / #B02822 / #FDECEB / #FFFFFF | #EA6F69 / #F2918C / #351B1C / #111214 |
| Rampa de estados st1…st6 | `--st1` / `--st2` / `--st3` / `--st4` / `--st5` / `--st6` | #7E93B1 / #6682D3 / #6068E3 / #514AE5 / #402DD7 / #3C2499 | #C4CFDF / #9FB1E9 / #8D94EF / #827DF1 / #7B6EEA / #6851DA |
| Texto sobre st1…st6 | `--on-st1` / `--on-st2` / `--on-st3` / `--on-st4` / `--on-st5` / `--on-st6` | #14161B / #14161B / #FFFFFF / #FFFFFF / #FFFFFF / #FFFFFF | #111214 / #111214 / #111214 / #111214 / #111214 / #FFFFFF |
| Cancelado / texto | `--st-x` / `--on-st-x` | #8C9099 / #14161B | #7D818A / #111214 |
| Series de gráfico 1 / 2 / 3 / 4 · grilla | `--graf-1` / `--graf-2` / `--graf-3` / `--graf-4` / `--graf-grid` | #4F46E5 / #108D83 / #6682D3 / #7E93B1 / #E4E7EC | #8E89F5 / #2EB8AD / #9FB1E9 / #C4CFDF / #2A2C31 |
| Tooltip y toast (fondo / texto) | `--inverso-bg` / `--inverso-fg` | #1F2228 / #F4F5F7 | #ECEDEF / #17181B |
Rampa de estados: ordinal acero → índigo profundo, con desplazamiento de tono además de luminancia para
separar vecinos (pre-aviso, contratado, en preparación, en inducción, equipamiento, operativo). En claro
st1–st6 van de L ≈ 0,29 a 0,05 (todas ≥ 3:1 sobre blanco); en oscuro de L ≈ 0,62 a 0,14 (todas ≥ 3:1 sobre
#1A1B1E). Por eso el texto del segmento cambia por estado (`--on-stN`).

### R3.3 Contraste verificado (WCAG 2.1, luminancia relativa)

Calculado con un script sobre los valores de `tokens.css` (bloque claro `:root` y bloque
`:root[data-theme="dark"]`). Texto ≥ 4,5:1; objetos gráficos, foco y bordes informativos ≥ 3:1. "Vecinos
rampa" es informativo (sin mínimo): los segmentos se separan además por un hueco y llevan el % y la leyenda.

| Par | Uso | Mínimo | Claro | Oscuro |
|---|---|---|---|---|
| `--fg` / `--bg` | texto | 4,5:1 | 16,88 | 16,00 |
| `--fg` / `--surface` | texto | 4,5:1 | 18,10 | 14,70 |
| `--fg` / `--surface-2` | texto | 4,5:1 | 16,43 | 13,40 |
| `--fg` / `--surface-lateral` | texto | 4,5:1 | 18,10 | 15,46 |
| `--fg-2` / `--surface` | texto 2 | 4,5:1 | 9,04 | 8,75 |
| `--fg-2` / `--surface-2` | texto 2 | 4,5:1 | 8,20 | 7,98 |
| `--fg-2` / `--bg` | texto 2 | 4,5:1 | 8,43 | 9,53 |
| `--muted` / `--bg` | atenuado | 4,5:1 | 5,40 | 6,07 |
| `--muted` / `--surface` | atenuado | 4,5:1 | 5,78 | 5,58 |
| `--muted` / `--surface-2` | atenuado | 4,5:1 | 5,25 | 5,09 |
| `--muted` / `--surface-lateral` | atenuado | 4,5:1 | 5,78 | 5,87 |
| `--accent-ink` / `--surface` | enlace | 4,5:1 | 7,90 | 8,37 |
| `--accent-ink` / `--bg` | enlace | 4,5:1 | 7,37 | 9,11 |
| `--accent-ink` / `--accent-soft` | enlace sobre suave | 4,5:1 | 6,97 | 6,95 |
| `--accent-ink` / `--surface-2` | enlace | 4,5:1 | 7,17 | 7,63 |
| `--on-accent` / `--btn-primario` | botón primario | 4,5:1 | 6,29 | 5,45 |
| `--on-accent` / `--btn-primario-hover` | botón primario hover | 4,5:1 | 7,90 | 4,62 |
| `--good-ink` / `--surface` | tinta | 4,5:1 | 6,71 | 9,40 |
| `--warn-ink` / `--surface` | tinta | 4,5:1 | 6,80 | 9,48 |
| `--crit-ink` / `--surface` | tinta | 4,5:1 | 6,62 | 7,55 |
| `--good-ink` / `--good-soft` | chip | 4,5:1 | 5,97 | 8,57 |
| `--warn-ink` / `--warn-soft` | chip | 4,5:1 | 6,13 | 8,41 |
| `--crit-ink` / `--crit-soft` | chip | 4,5:1 | 5,79 | 6,95 |
| `--fg-2` / `--surface-2` | chip neutro | 4,5:1 | 8,20 | 7,98 |
| `--on-crit` / `--crit` | .mk.vencida | 4,5:1 | 5,00 | 6,23 |
| `--inverso-fg` / `--inverso-bg` | tooltip/toast | 4,5:1 | 14,61 | 15,15 |
| `--focus` / `--surface` | foco | 3:1 | 6,29 | 8,37 |
| `--focus` / `--bg` | foco | 3:1 | 5,87 | 9,11 |
| `--focus` / `--surface-lateral` | foco | 3:1 | 6,29 | 8,80 |
| `--accent` / `--surface` | gráfico | 3:1 | 6,29 | 5,77 |
| `--teal` / `--surface` | gráfico | 3:1 | 4,07 | 7,03 |
| `--graf-1` / `--surface` | serie 1 | 3:1 | 6,29 | 5,78 |
| `--graf-2` / `--surface` | serie 2 | 3:1 | 4,07 | 7,03 |
| `--good` / `--surface` | gráfico | 3:1 | 4,18 | 7,07 |
| `--warn` / `--surface` | gráfico | 3:1 | 3,46 | 7,24 |
| `--crit` / `--surface` | gráfico | 3:1 | 5,00 | 5,72 |
| `--good` / `--surface-2` | barra/pista | 3:1 | 3,79 | 6,45 |
| `--warn` / `--surface-2` | barra/pista | 3:1 | 3,14 | 6,60 |
| `--crit` / `--surface-2` | barra/pista | 3:1 | 4,53 | 5,22 |
| `--teal-ink` / `--teal-soft` | KPI destacado teal | 4,5:1 | 5,40 | 8,18 |
| `--fg-2` / `--teal-soft` | KPI destacado teal | 4,5:1 | 8,00 | 7,72 |
| `--fg-2` / `--accent-soft` | KPI destacado índigo | 4,5:1 | 7,97 | 7,27 |
| `--teal-ink` / `--surface` | tinta teal | 4,5:1 | 6,11 | 9,28 |
| `--crit-ink` / `--surface-2` | tinta en fila hover | 4,5:1 | 6,01 | 6,88 |
| `--warn-ink` / `--surface-2` | tinta en fila hover | 4,5:1 | 6,17 | 8,64 |
| `--good-ink` / `--surface-2` | tinta en fila hover | 4,5:1 | 6,09 | 8,57 |
| `--muted` / `--surface-3` | selector de tema inactivo | 4,5:1 | 4,84 | 4,51 |
| `--fg` / `--surface-3` | control segmentado | 4,5:1 | 15,14 | 11,89 |
| `--st1` / `--surface` | rampa vs superficie | 3:1 | 3,14 | 10,94 |
| `--on-st1` / `--st1` | texto segmento | 4,5:1 | 5,77 | 11,90 |
| `--st2` / `--surface` | rampa vs superficie | 3:1 | 3,69 | 8,15 |
| `--on-st2` / `--st2` | texto segmento | 4,5:1 | 4,91 | 8,87 |
| `--st3` / `--surface` | rampa vs superficie | 3:1 | 4,58 | 6,24 |
| `--on-st3` / `--st3` | texto segmento | 4,5:1 | 4,58 | 6,80 |
| `--st4` / `--surface` | rampa vs superficie | 3:1 | 6,07 | 5,05 |
| `--on-st4` / `--st4` | texto segmento | 4,5:1 | 6,07 | 5,49 |
| `--st5` / `--surface` | rampa vs superficie | 3:1 | 8,16 | 4,31 |
| `--on-st5` / `--st5` | texto segmento | 4,5:1 | 8,16 | 4,70 |
| `--st6` / `--surface` | rampa vs superficie | 3:1 | 11,03 | 3,10 |
| `--on-st6` / `--st6` | texto segmento | 4,5:1 | 11,03 | 5,56 |
| `--st-x` / `--surface` | cancelado | 3:1 | 3,20 | 4,41 |
| `--on-st-x` / `--st-x` | texto cancelado | 4,5:1 | 5,66 | 4,80 |
| `--st1` / `--st2` | vecinos rampa | — | 1,17 | 1,34 |
| `--st2` / `--st3` | vecinos rampa | — | 1,24 | 1,31 |
| `--st3` / `--st4` | vecinos rampa | — | 1,33 | 1,24 |
| `--st4` / `--st5` | vecinos rampa | — | 1,34 | 1,17 |
| `--st5` / `--st6` | vecinos rampa | — | 1,35 | 1,39 |

Resultado: 0 pares bajo el mínimo en ambos temas.

---

## Revisión 4: formato de `propuesta-flujo-simple.html` (vigente)

Reemplaza a las revisiones anteriores en paleta, tipografía, radios y armazón. La referencia es
`../propuesta-flujo-simple.html`.

- **Armazón:** sin barra lateral. Franja superior con selector de vista en píldora, título de la vista y
  contenedor redondeado (`--r-xl`) con cabecera «Traza Ingresos», secciones en píldora y contenido.
- **Paleta:** fondo azul grisáceo, superficies blancas, azul acero (#315E85) como acento y verde suave
  para lo completado. Valores en `src/styles/tokens.css`.
- **Tipografía:** Arial / Helvetica. Sin rótulos en mayúsculas.
- **Controles:** botones, campos y selectores en píldora; tablas redondeadas con cabecera suave.
- **Tema:** claro por defecto; «Según el sistema» y oscuro siguen disponibles en el selector.
