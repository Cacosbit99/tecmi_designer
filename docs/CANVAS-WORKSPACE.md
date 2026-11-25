# Área de lienzo modular

`dist/canvas-workspace.js` reorganiza los controles existentes después de que el editor, los paneles y las herramientas estén listos. `dist/canvas-workspace.css` mantiene Crystal Glass, el modo oscuro y la adaptación al ancho disponible del lienzo.

- Fila de documento: dimensiones, Lienzo (redimensionar), Vista (encajar, selección, ampliar área, ajuste, guías y área segura), vista previa e IA Studio.
- Fila contextual: fuente y tamaño para texto; Foto/QR cuando corresponde; Estilo, Posición y Más. Los controles se mueven conservando sus nodos, identificadores y handlers originales. Agrupar/desagrupar aparecen según la selección.
- Páginas: cabecera compacta con añadir, organizar, animar y vista general. Las miniaturas se pliegan por defecto con una página y se abren con varias; el usuario puede cambiarlo sin modificar el documento.
- Pie: modos de selección, ayuda y controles originales de zoom. La ampliación visual no cambia las dimensiones exportadas.

Los menús se cierran con Escape, fuera de su área o al cambiar la selección. Los accesos a foto dirigen a las herramientas originales. Las etiquetas accesibles se conservan también cuando solo se muestran iconos. Los observadores y listeners globales se desconectan al salir.

No cambia esquemas, medios ni documentos; no introduce dependencias o servicios. Las tres pruebas añadidas a `tests/editor.test.cjs` verifican identidad de controles, navegación sin guardados, zoom/área segura, contexto, opacidad/escala con deshacer, grupos y páginas editables. Validación visual en una biblioteca temporal: selección de texto/foto, acceso a encuadre, añadir página y deshacer, zoom y visor de presentación.
