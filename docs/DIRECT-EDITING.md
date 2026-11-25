# Edición directa y menú contextual

El texto se puede editar en el lienzo y dentro del bloque de su capa.
**Enter** abre la edición de un texto seleccionado cuando el foco está en el
lienzo; el doble clic también permite entrar. Los controles, menús y diálogos
conservan sus propias teclas. Durante la escritura, **Ctrl+Enter** confirma y
**Escape** cancela. Salir del campo confirma el contenido.

En la lista de capas, el bloque de texto tiene su editor y una acción para
editar sobre el lienzo. El nombre de la capa se cambia por separado con
**F2** o **Renombrar**. Los grupos conservan sus miembros editables y las capas
bloqueadas deben desbloquearse antes de cambiar su contenido.

El clic derecho funciona sobre el lienzo, sus elementos y los bloques de la
lista de capas. También se abre con la tecla de menú o **Shift+F10**. Sus
acciones dependen de la selección e incluyen editar, renombrar, duplicar,
agrupar, ordenar, alinear, mostrar, bloquear y eliminar. El menú nativo de
texto se conserva dentro de los campos de escritura.

Los cambios de contenido y las acciones de organización utilizan el historial
del editor. Abrir el menú no crea un cambio de documento. Los bloqueos y las
posiciones fijas se respetan; la visibilidad se controla independientemente.

La implementación se reparte entre `app.js` y `layer-blocks.js` para los
editores de texto, `layer-actions-core.js` para las operaciones validadas y
`editor-context-menu.js` para su presentación y navegación por teclado.
Estos cambios se aplican desde el repositorio local vinculado; no cambian
el motor de escritorio ni el formato de los archivos de proyecto.
