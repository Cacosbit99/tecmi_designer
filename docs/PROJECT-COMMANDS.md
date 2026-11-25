# Barra de proyecto y formatos

La barra superior del editor reúne **Inicio, Archivo, Redimensionar, Editar,
Configuración del proyecto, Deshacer/Rehacer, Presentar y Exportar**.
Los controles nativos se reubican para conservar sus acciones e historial.
Configuración también incluye apariencia, carpetas y actualizaciones locales.

En **Redimensionar** puedes elegir un formato digital o de impresión, escribir
medidas e intercambiar ancho y alto. La vista previa no modifica el proyecto.

- **Encajar** escala y centra sin deformar. Puede dejar espacio libre.
- **Rellenar** escala hasta cubrir el formato. Puede dejar contenido fuera.
- **Solo lienzo** conserva el tamaño y la posición de los elementos.

Puedes aplicar el formato a la página actual o a todas las páginas. El cambio
conserva las capas editables y se revierte con un paso de Deshacer. Se mantienen
los límites de 100–8192 píxeles por lado y 32 megapíxeles por página. El ajuste
es proporcional; revisa la composición al cambiar entre formatos muy distintos.
Los formatos A4 y Carta indican dimensiones en píxeles calculadas para 300 ppp;
la configuración física final depende de la exportación y la impresión.

`canvas-formats.js` contiene el motor compartido con los formatos rápidos;
`canvas-format-ui.js` muestra el diálogo; `project-topbar.js` organiza los
comandos después de los módulos del espacio de trabajo. No requieren cambiar
Electron ni los datos del usuario. En la instalación vinculada, recarga el
editor después de guardar o usa el panel de actualizaciones locales.

La cabecera continua usa un degradado turquesa-violeta. La barra contextual
oscura se centra sobre el lienzo y muestra las acciones de foto, texto o forma
según la selección. context-toolbar.js conserva los controles originales y
sus atajos; context-toolbar.css define esta presentación. Los ajustes de Vista
y Lienzo están en el pie del editor. Las ventanas pequeñas usan más iconos.


Desde Windows 1.1.3, el engranaje agrupa Proyecto, Apariencia, Archivos y
Servicios locales. Tema, Fluidez, MCP y conexión se mantienen dentro de ese
menú. La barra nativa permanece oculta por defecto y se abre con Alt; sus
comandos y atajos se conservan. Este cambio del escritorio requiere instalar
la versión 1.1.3; recargar el editor solamente no cambia la barra nativa.
