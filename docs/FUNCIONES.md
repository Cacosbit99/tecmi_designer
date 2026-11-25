# Funciones disponibles

Tecmilenio Designer es un editor local de diseños con capas editables y páginas.

| Área | Funciones de interfaz | Desde MCP |
|---|---|---|
| Proyectos | Crear, abrir, renombrar, importar/exportar .tecmi y JSON | Crear vacío, listar, leer, renombrar |
| Lienzo | Tamaños, formatos sociales/impresión, encajar, cubrir, solo lienzo | `resize_canvas`, `set_canvas` heredado |
| Texto | Fuente, tamaño, peso, alineación, interlineado, espaciado, degradado, curva, volumen, formato parcial | `update_layer` con propiedades admitidas |
| Capas | Selección, grupos, orden, visibilidad, bloqueos | Agregar, actualizar, duplicar, eliminar, agrupar, alinear, `layer_action` |
| Páginas | Añadir, duplicar, organizar y presentar | Listar, añadir/duplicar; `pageId` para operaciones dirigidas |
| Fotos | Recorte, ajustes, máscaras, restaurar original, quitafondos y borrador | Ajustes/recorte/máscara; sin ejecución del borrador ni quitafondos |
| Biblioteca | Plantillas, elementos, familias, recursos, componentes y marca | Buscar elementos, listar/importar paquetes; insertar elementos |
| Movimiento | Presentación, animación y paralaje | Sin modificación de animación/paralaje por MCP |
| IA | Bloques, escenas y generación mediante proveedores configurados | No se ejecuta IA mediante estas herramientas MCP |
| Salida | PNG/JPEG/PDF, páginas en ZIP y proyecto portátil según diálogo | Sin tool de exportación; usar interfaz |
| Respaldo | Crear, verificar, importar, restaurar y etiquetar | Crear, listar y verificar; sin restauración |

Límites del adaptador: 50 operaciones por lote, respuesta 4 MB, espera hasta
10 segundos. `includeMedia` está desactivado por defecto. Geometría: lienzos
100–8192 px y máximo 32 millones de píxeles. El esquema descubierto es la
autoridad sobre propiedades y rangos; el backend vuelve a validar todo.

Enter/doble clic abre edición de texto en lienzo. El lápiz del bloque edita
dentro de la lista. Ctrl+Enter guarda y Escape cancela. El clic derecho ofrece
acciones contextuales sin sustituir el menú nativo dentro de los campos.

## Guías por módulo

- Barra superior y configuración: [PROJECT-COMMANDS.md](PROJECT-COMMANDS.md).
- Texto en lienzo/bloque y clic derecho: [DIRECT-EDITING.md](DIRECT-EDITING.md).
- Bloques y selección: [LAYER-BLOCKS.md](LAYER-BLOCKS.md).
- Lienzo y paneles: [CANVAS-WORKSPACE.md](CANVAS-WORKSPACE.md), [SHARED-PANELS.md](SHARED-PANELS.md).
- Familias y contenido: [LOCAL-CONTENT.md](LOCAL-CONTENT.md), [ELEMENT-FAMILIES.md](ELEMENT-FAMILIES.md).
- Rellenos: [FILLS.md](FILLS.md). Biblioteca: [ELEMENTS-PANEL.md](ELEMENTS-PANEL.md).
- Plantillas: [YOUTUBE-TEMPLATES.md](YOUTUBE-TEMPLATES.md), [CREATIVE-DESIGN-COLLECTION.md](CREATIVE-DESIGN-COLLECTION.md).
- Proveedores y bloques IA: [PROVIDER_TESTING.md](PROVIDER_TESTING.md), [BACKEND.md](BACKEND.md).
- Respaldos: [backend-backups.md](backend-backups.md). Windows: [WINDOWS.md](WINDOWS.md).
- Conexión y herramientas MCP: [MCP.md](MCP.md). Skills: [CODEX-SKILLS.md](CODEX-SKILLS.md).

## Trabajo habitual

1. Abre un diseño como copia de una plantilla, o crea uno vacío.
2. Define el formato en Redimensionar. Escoge encajar, cubrir o solo lienzo.
3. Agrega contenido editable desde Elementos, Texto o Biblioteca. Selecciona
   una capa para mostrar su barra contextual. Usa el bloque si hay objetos superpuestos.
4. Edita texto con doble clic/Enter o el lápiz del bloque; confirma con Ctrl+Enter.
5. Usa clic derecho para agrupar, ordenar, alinear, ocultar o bloquear.
6. Guarda el proyecto editable .tecmi para trasladarlo y exporta el formato final
   en el diálogo de exportación. La imagen final no reemplaza el proyecto editable.

El guardado local, las revisiones y Deshacer tienen funciones distintas: una
revisión preserva una versión guardada; Deshacer controla la sesión del editor.
No confundas un trabajo de IA pendiente ni un comando queued con una edición terminada.
