# Servicios locales y panel Proyectos

Esta ampliación conserva SQLite, el formato de proyecto `version: 1`, el guardado por revisión, los archivos `.unes` y Crystal Glass. No incorpora nube, cuentas ni facturación. Las migraciones son aditivas, transaccionales y quedan registradas en `schema_migrations`. Abrir una biblioteca no reescribe sus documentos.

## Servicios

| API | Función |
| --- | --- |
| `GET/POST /api/brands` | Kits de marca locales con fuentes del sistema o propias instaladas |
| `PUT/DELETE /api/brands/:id` | Editar o eliminar un kit inactivo |
| `POST /api/brands/:id/activate` | Cambiar de identidad sin modificar diseños existentes |
| `GET/PUT /api/brand` | Contrato compatible de la marca activa |
| `GET /api/catalog` | Índice SQLite FTS5 de proyectos, archivos, componentes, plantillas y elementos de paquetes |
| `PATCH /api/catalog/:kind/:id` | Categoría y etiquetas de recursos propios |
| `GET /api/trash` | Proyectos eliminados de la vista principal |
| `POST /api/trash/:id/restore` | Recuperar el mismo ID, documento y revisiones |
| `GET/POST /api/processing` | Cola persistente de exportaciones y recortes locales |
| `GET/DELETE /api/processing/:id` | Estado o cancelación explícita |
| `GET /api/processing/:id/content` | Descargar un resultado terminado |
| `GET /api/assets/:id/thumbnail` | Miniatura en caché; devuelve 202 con un trabajo cuando necesita prepararse |
| `GET /api/maintenance` | Integridad SQLite, tamaño, espacio reutilizable y versión de esquema |
| `POST /api/maintenance/optimize` | Optimizar índices y ejecutar un checkpoint pasivo de WAL |
| `POST /api/engines/check` | Comprobar dependencias/modelo locales y consultar modelos de proveedores configurados compatibles, sin generar contenido |
| `GET /api/document-schema` | Contrato versionado de las extensiones compatibles |

El catálogo admite `q`, `kind`, `category`, `status`, `limit` (máximo 60) y `offset`. La búsqueda trata igual letras con y sin acentos y compone expresiones FTS parametrizadas. La ruta anterior de listas sigue disponible para los módulos existentes.

Los respaldos portables incluyen kits de marca, fuentes, papelera y clasificación. Restaurar crea copias, remapea recursos y mantiene la identidad actual. No se implementa vaciado automático ni borrado definitivo de proyectos.

## Recuperación y procesos

La IA acepta `requestId` estable. Una repetición con el mismo contenido devuelve el trabajo existente; contenido distinto devuelve 409. AI Horde e Higgsfield conservan el identificador remoto y pueden volver a consultar esa solicitud tras reiniciar. Una operación sin punto de recuperación queda interrumpida: nunca se vuelve a generar automáticamente. La recuperación requiere que el proveedor siga ofreciendo el resultado y que sus credenciales sigan configuradas.

La cola local ejecuta un trabajo a la vez y admite 20 pendientes. Un proceso local interrumpido vuelve a la cola; cancelarlo explícitamente conserva el estado cancelado. Quitar fondo utiliza esta cola y mantiene las comprobaciones de selección, la foto original y Deshacer. Al cerrar, se detienen los subprocesos de recorte y renderizado.

La exportación usa un proceso Electron invisible, con sandbox, sin Node en el documento, red bloqueada y recursos portables. PDF conserva texto seleccionable y formas vectoriales; determinados efectos pueden rasterizarse. PNG/JPG salen a las dimensiones reales del documento; varias páginas generan ZIP. PDF admite tamaños distintos mediante páginas CSS nombradas. SVG conserva capas gráficas; su ajuste tipográfico usa la vista previa SVG aproximada. Los vídeos mantienen su salida interactiva existente y no se aceptan en este exportador de imágenes/PDF.

Los archivos temporales del renderizador se crean en una carpeta propia del sistema temporal y se retiran al terminar. No se reutiliza el perfil del usuario. En Windows, el motor debe ejecutarse con los permisos normales de la aplicación; no se desactiva el sandbox de Chromium.

## Documento y edición

Las extensiones opcionales conservan compatibilidad con los proyectos anteriores:

- `textRuns`: rangos por posición con color, peso, cursiva y subrayado. Los rangos se conservan al guardar y el renderizador muestra los fragmentos. No sustituye la futura interfaz de selección y formato de palabras; texto curvo y efectos complejos siguen sujetos a sus reglas existentes.
- `vector`: trazado SVG seguro sobre una capa `rect`, con `d`, `width` y `height`. Se puede mover, escalar, rotar, colorear y exportar; el editor de nodos Bézier no forma parte de este cambio.
- `componentRef`: referencia con ID y revisión. Conserva procedencia; no activa propagación automática de cambios entre copias.

El MCP admite estas propiedades y mantiene la validación final atómica del documento.

## Interfaz y validación

Proyectos muestra tarjetas con miniatura, estado y acciones; las pestañas separan Recientes, En curso, Finalizados, Archivos, Versiones, Papelera, Procesos y Sistema. Los controles originales de archivo y tamaño permanecen montados y conservan sus eventos. Abrir otro diseño exige conservar los cambios pendientes. Procesos se actualiza automáticamente mientras haya trabajos activos y el panel esté visible.

Biblioteca ofrece el catálogo paginado con inserción mediante los importadores originales y clasificación de recursos propios. Marca permite elegir kit y guardar fuentes distintas de Inter.

Las pruebas usan bases temporales y proveedores simulados. El exportador también se prueba con Chromium real: PDF de dos páginas con operadores de texto/ToUnicode y PNG independientes de tamaño exacto. La comprobación visual incluye filtros, papelera, fuentes y exportación real de una plantilla con fotos. Las comprobaciones de modelos no equivalen a una generación real ni afirman cuota disponible.

Referencias de implementación: [Electron webContents](https://www.electronjs.org/docs/latest/api/web-contents), [Google Models](https://ai.google.dev/api/models).
