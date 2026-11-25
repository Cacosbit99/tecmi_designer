# Backend local — Tecmilenio Designer

Actualización del 30-10-2026: consulta [Servicios locales y panel Proyectos](LOCAL-SERVICES.md) para kits de marca, catálogo indexado, papelera, migraciones, recuperación de trabajos y exportación en segundo plano. Las secciones fechadas posteriores documentan validaciones históricas, no una nueva comprobación de proveedores externos.

## Datos y compatibilidad

Node 24 sirve el editor y una API del mismo origen. SQLite almacena proyectos, 30 versiones por proyecto, plantillas, marca, recursos binarios, carpetas y trabajos. Las consultas usan parámetros. El documento de capas conserva su versión 1; se admiten extensiones opcionales validadas para fragmentos de texto, trazados y referencias de componentes.

`workspace-store.js` conserva el respaldo IndexedDB existente. Serializa escrituras y usa la revisión del proyecto como condición de actualización. Ante conflicto HTTP 409 no sustituye el documento remoto ni descarta la copia local. Una copia independiente resuelve el conflicto sin sobrescritura.

Las vistas previas SVG son representaciones aproximadas de capas y tipografía, con texto escapado y fuentes locales. Las capas de video aparecen como marcadores. La exportación Canvas existente se conserva; el nuevo exportador en segundo plano utiliza Chromium aislado y añade PDF con texto y formas vectoriales.

## API

| Ruta | Función |
| --- | --- |
| GET /api/session | Sesión local y catálogo sin secretos |
| GET /api/health | Estado de SQLite |
| GET, POST /api/projects | Lista y creación |
| GET, PUT, DELETE /api/projects/:id | Apertura, guardado con revisión y envío a Papelera |
| GET /api/projects/:id/versions | Historial |
| GET /api/projects/:id/versions/:revision | Lectura para restaurar como nueva revisión |
| GET /api/projects/:id/preview.svg | Vista previa |
| GET, POST /api/templates | Plantillas propias |
| GET, DELETE /api/templates/:id | Abrir o eliminar plantilla |
| GET, POST /api/assets | Biblioteca y carga |
| PATCH /api/assets/:id | Cambiar nombre o carpeta |
| GET /api/assets/:id/content | Archivo, con rangos para video |
| GET, POST /api/folders | Carpetas |
| GET, PUT /api/brand | Paleta y logo |
| GET /api/providers | Proveedores, modelos, capacidades y estado de claves |
| POST /api/ai/generate | Crear trabajo con proveedor/modelo explícitos |
| GET /api/ai/jobs | Trabajos recientes y resultados reutilizables |
| GET, DELETE /api/ai/jobs/:id | Estado y cancelación de la espera |

Crear un trabajo acepta `type`, `provider`, `model`, `prompt`, `document: {width,height}` y opcionalmente `source: {src}`. Imagen/edición producen `asset`, texto produce `text`, video produce un recurso MP4. No se permite un modelo incompatible. Los proveedores sin clave devuelven 503. Como máximo se ejecutan tres trabajos de IA a la vez.

## Límite de seguridad y operación

Este servidor es local y monousuario. Escucha en 127.0.0.1, verifica Host/Origin y requiere un token por proceso para escrituras. No implementa cuentas, permisos entre usuarios, publicación pública ni colaboración en tiempo real. No debe exponerse en Internet tal como está.

Se admiten 64 MB por cuerpo JSON y 15 MB por archivo o resultado generado. Se comprueba la firma de PNG/JPEG/WEBP/MP4 y se deduplican los recursos por SHA-256. Los enlaces de resultados externos se descargan desde HTTPS público con dirección resuelta fijada por conexión, tamaño limitado y validación de cada redirección; las credenciales no se reenvían a otro origen.

Las credenciales y `data/` están excluidas de Git. La API nunca devuelve claves. Los trabajos con identificador remoto recuperable vuelven a consultar esa misma solicitud; los demás quedan interrumpidos, sin reenvío automático. Cancelar detiene la espera local; no garantiza que el proveedor cancele procesamiento o cargos ya iniciados.

## Validación y fuentes

La revisión del 503 incorpora mensajes separados para saturación, cuota y permisos. Solo Gemini texto reintenta un HTTP 503 explícito, con un máximo de tres intentos totales y esperas de 1,5 y 3 segundos. Cancelar interrumpe también esas esperas. Los tiempos de espera, errores de cuota y trabajos multimedia no se reenvían automáticamente. Las 38 pruebas incluyen recuperación tras 503, agotamiento del límite, cancelación y ausencia de reintentos para los otros casos.

Verificación final del 20-10-2026: desde el navegador se ejecutó un bloque Idea / prompt con Google Gemini 3.1 Flash Lite. Google devolvió inicialmente 503; el reintento terminó correctamente, el bloque mostró Completado y guardó el texto generado. La disponibilidad sigue dependiendo de Google; no se activó facturación.

36 pruebas: regresiones existentes, API y persistencia real en SQLite temporal, conflictos, biblioteca, marca, trabajos, rutas por proveedor y flujo de interfaz. Google Gemini 3.1 Flash Lite respondió `OK.` en una prueba directa real de texto el 20-10-2026, con Free tier verificado. Una segunda prueba a través de la cola del backend recibió HTTP 503 de Google; el trabajo quedó registrado como fallido. Gemini 3.8 agotó el tiempo de espera durante esta prueba. Imagen/video con proveedores de pago quedan sin comprobación real. En el navegador se verificaron el guardado, la tarjeta de vista previa y la reapertura de un documento.

- [OpenAI Images](https://developers.openai.com/api/docs/guides/image-generation)
- [Google generateContent](https://ai.google.dev/api/generate-content)
- [Google imagen](https://ai.google.dev/gemini-api/docs/image-generation)
- [Google Gemini Omni](https://ai.google.dev/gemini-api/docs/omni)
- [Google precios y cuotas gratuitas](https://ai.google.dev/gemini-api/docs/pricing)
- [Higgsfield Quickstart](https://docs.higgsfield.ai/docs/quickstart)
- [Higgsfield ciclo de trabajos](https://docs.higgsfield.ai/docs/concepts/requests)

El catálogo es explícito y versionado; nuevas variantes requieren revisar su contrato y añadir pruebas. Higgsfield incluye SOUL V2 para imagen, no todos los modelos de su plataforma.

## Flyers y lienzo editable por estructura — 20-10-2026

Se añadieron cuatro composiciones parametrizadas de flyer, generación local sin API, dirección creativa opcional con Gemini y edición de escenas JSON validada sin ejecutar código. La aplicación conserva las capas como elementos editables y permite deshacer la aplicación de una escena. Cada flyer nuevo se guarda como proyecto separado. Se incluyó un modo de lienzo amplio y se sustituyó el logo por un PNG con transparencia real.

Validación: 43 pruebas aprobadas, con generación de composición, persistencia, conservación del proyecto anterior, edición JSON, deshacer y respuesta de IA controlada. En navegador se creó un flyer con el recurso real de AI Horde y se guardó la plantilla UNES · Laboratorio creativo con 13 capas, incluido el logo transparente. La prueba real del nuevo flujo Gemini agotó sus tres intentos con HTTP 503; no se presenta como validada en vivo. El motor local funciona sin esa dependencia.

El estudio ofrece cuatro estructuras de diseño; todavía no es un ejecutor libre de React/Remotion ni un generador de vídeo. El JSON representa el documento del editor, no código arbitrario.
