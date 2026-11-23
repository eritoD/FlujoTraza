# Traza Ingresos — frontend

Vista de Jefatura de proyecto y vista de Logística / Bodega sobre un mismo modelo (`Ingreso` como raíz).

Empieza por el [Mapa de proyecto](../MAPA-PROYECTO.md): diagnóstico, diagramas de flujo,
mapa de áreas, brechas y hoja de ruta. El detalle técnico está en
[ARQUITECTURA.md](./ARQUITECTURA.md) y el visual en [DISENO-VISUAL.md](./DISENO-VISUAL.md).

## Cómo correr

Requiere Node 20.19+ (probado con Node 26) y npm.

```bash
npm install
npm run dev        # servidor de desarrollo (http://localhost:5173)
npm run build      # tsc -b + vite build → dist/
npm run preview    # sirve dist/
npm test           # Vitest: domain/ y mock (incluye paridad con el prototipo)
npm run typecheck  # tsc -b --noEmit
```

## Estructura

```
src/
  app/         proveedores, rutas, barra superior (AppShell), sesión y 404
  styles/      tokens.css, base.css y prototipo.css (clases del prototipo sin renombrar)
  domain/      lógica pura: tipos, constantes, fechas hábiles, reglas, filtros, métricas,
               solicitudes, catastro y avisos (con pruebas en __tests__/)
  services/    api.ts (contrato IngresosApi), queries.ts (hooks react-query),
               mock/ (datos de ejemplo deterministas) y http/ (cliente REST)
  components/  piezas de UI compartidas (Panel, Chip, MarcaTarea, Drawer, Tooltip, Toast…)
  features/    jefatura/, logistica/ y avisos/ (páginas de los paquetes A–D)
```

Las páginas nunca llaman a la API directamente: usan los hooks de `services/queries.ts`.

## Del mock al backend real

La implementación se elige en `src/services/crearApi.ts` según variables de entorno
(ver `.env.example`; copiar a `.env.local`):

| Variable | Valor | Efecto |
|---|---|---|
| `VITE_API_MODE` | `mock` (por defecto) | Datos de ejemplo en memoria, fecha de corte 12 nov 2026 |
| `VITE_API_MODE` | `http` | Cliente REST de `services/http/httpApi.ts` |
| `VITE_API_URL` | p. ej. `https://intranet/api/v1` | Base del backend (obligatoria en modo `http`) |
| `VITE_MOCK_LATENCIA_MS` | `120` | Latencia simulada del mock |

```bash
VITE_API_MODE=http VITE_API_URL=http://localhost:8000/api/v1 npm run dev
```

El backend debe implementar los endpoints de ARQUITECTURA.md §7.2. Las funciones de `src/domain/`
son la especificación ejecutable de los estados derivados que debe entregar. En modo `http`, avisos
y resumen de Logística se refrescan cada 60 s.

Nota de despliegue: las rutas usan `createBrowserRouter`; el servidor debe devolver `index.html` para
cualquier ruta, o bien cambiar a `createHashRouter` en `src/app/rutas.tsx`.
