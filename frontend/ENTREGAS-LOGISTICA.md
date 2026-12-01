# Seguimiento de Logística en Traza

Acreditación emite el preaviso al seleccionar y crea la orden al confirmar el ingreso. Traza muestra tres frentes por técnico (las líneas pueden compartir un folio de grupo):

1. **Suite:** Bodega registra la solicitud. Confirmar la creación de la cuenta requiere el correo de TI y el alta en el sistema; no basta con solicitarla.
2. **EPP:** la dotación prevista se puede consultar y preparar desde el preaviso sin asignarla. Solo la Suite confirmada habilita asignar y entregar en el aplicativo de Logística. Solo una entrega completa importada cierra EPP. La demo aún exige EPP completo y CAEM online aprobado para el práctico, hasta acordar cuáles son los EPP básicos suficientes.
3. **Herramientas:** requiere Suite confirmada. Se confirma por archivo después de EPP completo y CAEM práctico aprobado.

Traza no reserva, compra, calcula existencias operativas ni registra salidas de bodega. El aplicativo externo mantiene ese registro. Los datos de stock de ejemplo anteriores permanecen como antecedentes del mock, no como un inventario actualizado. La ruta anterior de Catastro dirige a la lista por técnico.

## Importación provisional

En **Logística → Importar entregas**, selecciona un CSV en UTF-8. La cabecera lleva estas columnas en orden:

```csv
ingreso_id,rut,tipo,estado,fecha
ing-01,,epp,completa,2026-11-12
,12.345.678-5,herramientas,parcial,2026-11-12
```

- Usa el ID del ingreso o el RUT del técnico. Si envías ambos, deben identificar al mismo ingreso vigente.
- Usa `epp` o `herramientas`, y `parcial` o `completa`; no envíes asignaciones ni despachos. Los estados corresponden al avance global de esa asignación, no a movimientos de ítems individuales.
- Envía una sola fila por técnico y tipo. Se admite coma o punto y coma; no se admiten campos en varias líneas. La fecha de entrega no puede superar la fecha de corte.
- La vista previa no modifica datos. Al confirmar, solo se consideran las filas aplicables de esa vista previa y se vuelven a validar. Volver a importar no duplica una confirmación ni revierte una entrega completa.

El formato debe validarse con una exportación real de Bodega. La implementación ejecutable está en la API mock (datos en memoria, se pierden al recargar). El cliente HTTP declara las operaciones; para producción, el backend debe implementarlas, persistir los hitos y aplicar las mismas validaciones.
