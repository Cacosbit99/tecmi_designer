# Auditoría del editor — Crystal Studio 0.3

## Hallazgos corregidos

| Hallazgo | Cambio implementado |
| --- | --- |
| El panel aplicaba una comprobación numérica a texto, nombres y colores, rechazando esos cambios. | Conversión y validación por tipo de campo; controles bloqueados cuando la capa está bloqueada. |
| Seleccionar una capa abría historial y borraba la posibilidad de rehacer; los elementos podían perder la captura de arrastre al reconstruirse. | Historial sólo al comenzar un movimiento; captura sobre el elemento actual y render diferido durante el arrastre. |
| La imagen se veía recortada en el lienzo pero se estiraba al exportar. | Cálculo compartido de encuadre proporcional para cubrir o contener; mismo giro y límites en el PNG/JPG. |
| El texto se centraba verticalmente en pantalla y comenzaba arriba en el PNG. | Posición superior coherente con el exportador y recorte al rectángulo de la capa. |
| Los bloqueos no impedían todos los cambios desde propiedades/orden. | Validación del bloqueo en controles y acciones de ordenado. |
| Los proyectos importados sólo validaban ancho y alto. | Validación de tipos, IDs únicos, geometría, contenido, recursos y referencias de bloques. |
| Los archivos incrustados podían rebasar rápidamente localStorage. | IndexedDB como almacenamiento principal, guardado en cola y respaldo local explícito. |
| Los bloques no ofrecían modelo, origen ni orden configurable; su estado podía quedar ambiguo. | Modelo por bloque, selección de imagen de origen, reordenado, estado de ejecución y detención de la espera. |

## Herramientas incorporadas

Alineación en seis posiciones, rotación, encuadre, proporción con Shift, ajuste al centro con opción de desactivarlo, tamaño personalizado del documento, exportación PNG/JPG, transparencia del fondo del documento, ayuda de teclado, controles de foco y paneles accesibles en pantalla pequeña.

## Comprobaciones

Veintidós pruebas automatizadas de regresión cubren edición real de campos, bloqueos, historial, alineación/giro, geometría de exportación, flujo por bloques, rechazo de proyectos inválidos, guardado ordenado en IndexedDB y respaldo local. Se comprobó también sintaxis JavaScript, referencias HTML y archivos locales.

Las pruebas de DOM usan JSDOM y las de almacenamiento una implementación de IndexedDB para pruebas. La versión 0.6 también se abrió en un navegador local para comprobar visualmente el lienzo y la selección múltiple; esta comprobación no valida los proveedores externos.

## Dependencia externa pendiente

El conector gratuito de imagen AI Horde se incorporó en la versión 0.4. Google, video y otros proveedores necesitan backend, credenciales y saldo o cuota gratuita verificada. La conexión real de AI Horde todavía no fue verificada por el bloqueo HTTP 403 de este entorno. La interfaz identifica esa dependencia y conserva la configuración de los bloques. Detener un flujo interrumpe la espera y los siguientes pasos; no cancela automáticamente un trabajo ya enviado al proveedor.

## Corrección de color — versión 0.4

Se añadieron pruebas que reproducen el evento `input` del selector nativo y el fondo cubierto por las plantillas; las tres fallaron antes de la corrección. Ahora el color se actualiza en vivo sin desmontar el selector, el historial conserva un paso por ajuste y el control de fondo alcanza la capa de fondo de la plantilla manteniendo su bloqueo de posición. Los selectores rápido y de propiedades se sincronizan. Se versionaron las referencias de recursos para evitar reutilizar scripts antiguos después de actualizar el sitio.

## Arrastrar y soltar — versión 0.5

Elementos, textos, plantillas y recursos del panel tienen arrastre nativo. El lienzo calcula la posición según su escala; admite múltiples archivos y puede mover una capa existente desde el panel. Las capas se ordenan arrastrando sus filas y los bloques mediante sus cabeceras. Se conservó una referencia de arrastre interna para la fase protegida de HTML DataTransfer, en la que `getData` no puede leerse durante `dragover`. Las nuevas pruebas cubren esa condición, efectos de copia/movimiento, posición de caída, carga múltiple, inserción/reordenado de bloques y deshacer una plantilla.

## Comparación funcional y pulido — versión 0.6

La documentación pública de Canva describe selección múltiple, agrupación, control de capas, historial de versiones y exportación en varios formatos. En este paso se priorizó la selección múltiple como mejora compatible con el modelo de capas actual: Shift + clic, movimiento por arrastre o teclado, duplicado, borrado y color conjunto. Las capas bloqueadas conservan su protección. El editor aún no implementa grupos persistentes, varias páginas, historial de versiones entre sesiones ni colaboración; esas funciones requerirían ampliar el modelo del documento y el almacenamiento, por lo que no se presentan como completas.

Referencias funcionales: [grupos, capas y alineación](https://www.canva.com/help/layer-group-align/), [historial de versiones](https://www.canva.com/help/version-history/) y [tipos de exportación](https://www.canva.com/help/download-file-types/).

Se corrigió una condición de carrera al abrir el editor: una lectura tardía del proyecto guardado ya no reemplaza cambios hechos durante la carga. La exportación PNG transparente omite también la capa de fondo que cubre todo el lienzo, conservando las demás capas. Las pruebas comprueban ambos casos y la selección múltiple, incluido un único paso de deshacer para el movimiento conjunto.

## Backend y espacio de trabajo — versión 0.7

Se incorporaron proyectos e historial persistentes en SQLite, inicio con documentos, biblioteca con carpetas y un enrutador de proveedores y modelos. El historial entre sesiones pendiente en la versión anterior ya está implementado. Se conservan como pendientes los grupos persistentes, documentos de varias páginas y colaboración multiusuario. Consulta [BACKEND.md](BACKEND.md) para conocer la validación y los límites de cada proveedor.
