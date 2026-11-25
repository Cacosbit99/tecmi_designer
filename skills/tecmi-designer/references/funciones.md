# Funciones disponibles

Tecmilenio Designer es un editor local de diseños con capas editables y páginas.

| Área | Funciones de interfaz | Desde MCP |
|---|---|---|
| Proyectos | Crear, abrir, renombrar, importar/exportar .unes y JSON | Crear vacío, listar, leer, renombrar |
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
