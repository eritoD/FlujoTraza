# Flujo de preaviso a acreditación

1. En **Acreditación → Casos y calendario**, registra a la persona seleccionada. La fecha tentativa es opcional. Queda un solo caso y se emite un aviso interno a RRHH, Proyectos, Capacitación, Logística, TI y Flota. Si la selección fue errónea, se puede descartar con motivo antes de confirmar; las áreas reciben un aviso para detener la gestión.
2. Cada área puede abrir **Preavisos y compromisos** y registrar su fecha. Logística puede consultar la dotación prevista sin asignar ni entregar. Acreditación confirma la fecha de ingreso: se reutiliza el caso, se crea una única orden de ingreso con sus tareas y se conservan los compromisos.
3. Acreditación registra y vincula una ventana de folio por mandante o plataforma. Las fechas objetivo, los compromisos y el cierre de folio son distintos. El sistema advierte si un compromiso de RRHH o Capacitación supera el cierre; cuando el cierre se acerca, señala los requisitos faltantes.
4. Acreditación confirma documentación y registra la carga externa si completó los cursos requeridos y el folio está abierto. **En auditoría** no equivale a **acreditado**. Si se observa el expediente, registra motivo y área responsable, corrige y vuelve a enviar en la ventana vigente o en otra ventana del mismo mandante.
5. Una reprobación avisa a Capacitación, Acreditación y al proyecto. Capacitación gestiona la reinscripción; Acreditación cambia la ventana si hace falta. No se crea otro ingreso ni se pierden los cursos aprobados.

## Límites de la demo

- Los avisos se muestran dentro de Traza; no se envían por correo. El selector de roles no es autenticación. Los datos de la API mock se pierden al recargar.
- El calendario usa ventanas manuales y fecha de corte de la demo, sin conectarse a los portales del mandante. **Registrar carga** acredita que un operador hizo la carga externa; la aplicación no sube documentos.
- La matriz de cursos usa provisionalmente los cuatro cursos de la demo. Faltan validar las exigencias por mandante y perfil, los EPP básicos, los plazos y qué accesos dependen de la acreditación. No se deduce automáticamente que un técnico ya puede salir a terreno solo porque está acreditado.
- Antes de producción hay que implementar los endpoints HTTP, persistir casos y bitácora, autenticar y limitar la lectura por área/proyecto, acordar el canal de avisos y validar la exportación de Logística.
