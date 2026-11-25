# Arquitectura y validación interna

El editor sigue siendo una aplicación local sin etapa de compilación: `dist/` contiene las fuentes servidas por Node. Esta separación conserva el formato de documentos y las herramientas existentes; no requiere migrar los proyectos.

## Responsabilidades

| Módulo | Responsabilidad |
| --- | --- |
| `dist/core.js`, `project-core.js` | Validación, geometría, páginas y operaciones puras sobre documentos. |
| `dist/app.js` | Estado del editor, selección, historial, gestos y coordinación de las herramientas. |
| `dist/layer-renderer.js` | Capas DOM y efectos; reutiliza nodos cuando solo cambia selección o posición. |
| `dist/media-cache.js` | Carga y reutilización de imágenes; caché limitada, errores reintentables y limpieza de recursos temporales. |
| `dist/canvas-renderer.js` | Dibujo Canvas y exportación, sin modificar la página activa ni el documento original. |
| `dist/project-pages.js` | Barra de páginas; actualiza únicamente las miniaturas modificadas. |
| `dist/project-tools.js` | Marcos y máscaras de fotos. |
| `dist/component-library.js` | Biblioteca de componentes, persistencia y definiciones reutilizadas durante la búsqueda. |
| `dist/presentation.js`, `motion-core.js`, `motion-ui.js` | Visor de presentaciones y configuración de movimiento editable. |
| `dist/workspace-experience.js`, `design-aids.js` | Navegación, previsualización y ayudas de composición que no modifican las capas. |
| `server/index.cjs` | Composición de dependencias y ciclo de vida del servidor. |
| `server/http.cjs` | Frontera HTTP: host/origen, token, lectura JSON y archivos públicos. |
| `server/routes/projects.cjs`, `routes/library.cjs` | Rutas de documentos, versiones, recursos, fuentes y biblioteca. |
| `server/jobs.cjs`, `providers.cjs` | Ciclo de vida de trabajos y conexión con proveedores de IA. |
| `server/database.cjs` | Persistencia SQLite, transacciones, referencias a recursos y control de revisiones. |
| `server/diagnostics.cjs` | Diagnóstico local autenticado, sin claves, rutas privadas ni contenido de documentos. |

## Contratos que se conservan

- `UnesEditor.ready`, `document()`, `selection()`, `applyDocument()`, `updateLayers()` y `renderPage()` siguen conectando herramientas y editor. Renderizar y previsualizar no guarda cambios.
- `UnesCanvas.render()` produce un Blob. `renderProject()` exporta un conjunto de páginas sin navegar por el editor. Los documentos conservan capas nativas; el PDF sigue siendo raster.
- Los archivos se cargan explícitamente desde `index.html`. Las pruebas verifican que existan, tengan sintaxis válida y respeten el orden de dependencias.
- Los documentos antiguos siguen usando versión 1. Las propiedades opcionales de páginas, máscaras y movimiento se validan sin sustituir las fuentes originales.
- SQLite conserva revisión y versiones. Un guardado con revisión antigua devuelve conflicto; el cliente conserva su copia local y permite recuperación.
- La caché de metadatos de Inicio se invalida por revisión. Las definiciones de componentes se renuevan al actualizar la biblioteca. No son una segunda fuente de verdad.

## Pruebas internas

Requiere Node 24 o superior. Ejecutar desde la raíz:

```powershell
npm test
npm run test:backend
npm run test:smoke
```

`test:smoke` crea su propia base de datos en una carpeta temporal y levanta un servidor en un puerto local libre. Recorre seguridad de sesión/origen, CRUD, recursos, revisiones en conflicto, páginas, componentes, persistencia tras reinicio e IA simulada. No lee `.env`, no usa la base habitual ni llama proveedores externos. El resultado debe indicar `externalProviderCalls: 0`.

Con el servidor normal iniciado, `/api/health` confirma que SQLite responde. `/api/diagnostics` requiere el token de la sesión local y revisa esquema, acceso al almacenamiento, espacio disponible, runtime, trabajos y configuración de proveedores. Su resultado `providerConnectivity: not-tested` es deliberado: configuración presente no confirma cuota, facturación ni disponibilidad de una API externa. No pegar el token en incidencias o capturas.

Las pruebas de rendimiento cuentan operaciones, sin prometer FPS: reutilización de nodos, decodificaciones de imágenes, reconstrucciones de miniaturas y lecturas de componentes. Para comprobar fluidez visual, abrir una presentación con fotos, seleccionar y mover elementos, alternar páginas y probar zoom y vista previa. Conservar `data/` y `.env` fuera de Git.

## Límites de esta versión

Preparada para pruebas internas locales: escucha en `127.0.0.1` y no incorpora cuentas multiusuario, colaboración remota ni despliegue público. No expone la base de datos ni secretos como archivos estáticos. El flujo de exportación sigue siendo PDF y PNG/JPG; las animaciones se reproducen en el visor, sin exportación de vídeo o PPTX.

El estado del editor continúa centralizado en `app.js` para mantener coherentes los gestos y Deshacer. La separación actual permite extraer funciones adicionales de forma incremental y con pruebas; no introduce un segundo estado mutable ni un framework nuevo.
