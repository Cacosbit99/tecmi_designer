# Navegación compartida de los paneles

`dist/panel-browser.js` organiza Herramientas, Plantillas, Efectos, Marca, Biblioteca, Proyecto e IA con el mismo buscador, pestañas desplazables y filtros desplegables. `dist/panel-browser.css` conserva las superficies Crystal Glass y el modo oscuro. Elementos mantiene su catálogo compatible con este orden visual.

Las tarjetas se agrupan moviendo sus nodos originales. No se clonan acciones ni se reemplazan las funciones de importación, selección, efectos, marca o guardado. La vista general limita las tarjetas visibles por sección; los botones «Ver todo», las categorías y la búsqueda permiten acceder al catálogo completo. Biblioteca conserva la subida de archivos visible. Los efectos muestran una galería y abren un editor original cada vez. Buscar bloques de IA no modifica prompts ni cancela procesos.

El módulo espera las bibliotecas existentes, conserva el estado de cada buscador y actualiza grupos cuando las fuentes vuelven a renderizar. Se desconectan los observadores al salir. No añade dependencias, servicios externos, cambios de esquema ni migraciones de proyectos.

Las pruebas de `tests/panel-browser.test.cjs` cubren los siete paneles, categorías, handlers originales, navegación sin cambios en el documento, inserción de recursos y plantillas, campos de efectos y montajes tardíos del estudio de IA. La suite completa y la inspección visual usan proyectos temporales.

El acabado de Biblioteca, Herramientas y Marca se encuentra en panel-polish.js y panel-polish.css: miniaturas en tres columnas con menú por archivo, carpetas visibles, seis accesos rápidos y tarjeta de identidad con paleta hexadecimal. Conserva los handlers y el logo originales. Validación: suite completa 298 pruebas; pruebas específicas 9/9; comprobación visual en ambos temas. Verificación de integridad: 68 proyectos y 19 recursos, sin cambios en documentos, archivos ni configuración de marca.
