# Seleccionar y editar por bloques

El panel **Capas** organiza los elementos del lienzo en tarjetas con miniatura, nombre, tipo, visibilidad y bloqueo. El proyecto sigue usando el mismo formato de capas y grupos; no hay migración de archivos ni cambios en los recursos originales.

- Busca por nombre o contenido del texto. Filtra por tipo, visibilidad o bloqueo.
- Pulsa un bloque para seleccionar ese elemento sin moverlo. La selección se refleja en el lienzo y en Propiedades.
- Pulsa el encabezado de un grupo para seleccionarlo completo. Despliega la flecha para elegir un miembro sin desagrupar.
- Las casillas y Ctrl/Cmd + clic permiten sumar o quitar elementos. Shift + clic selecciona un intervalo; las flechas arriba/abajo recorren los bloques y Shift amplía el intervalo.
- **Todos** selecciona los resultados visibles y desbloqueados del filtro, incluidos miembros de grupos contraídos. **Limpiar** quita la selección.
- **Editar texto**, o doble clic en el bloque de texto, abre la edición directamente sobre el lienzo. Escape cancela; Ctrl + Enter o salir del texto guarda. El grupo se conserva.
- **Renombrar**, o F2 sobre el bloque, cambia su nombre. Enter guarda y Escape cancela. Los cambios se pueden deshacer.
- **Enfocar** acerca la selección sin alterar su tamaño. Pasar por un bloque señala temporalmente su encuadre en el lienzo; esa referencia no se exporta.
- Alt + clic sobre objetos superpuestos abre el selector sin iniciar un arrastre. La opción **Solo este elemento** evita seleccionar el grupo entero. Ctrl/Cmd + clic en el lienzo también permite seleccionar un miembro individual.

Los botones de ocultar y bloquear siguen disponibles. Los elementos bloqueados pueden seleccionarse desde el panel para desbloquearlos; no se habilita su edición mientras estén bloqueados.

## Integración

`dist/layer-blocks.js` mantiene la búsqueda, los filtros y el estado de los grupos fuera del documento. Reutiliza filas y miniaturas y registra una sola vez los eventos de arrastre, evitando recrear las imágenes en cada selección. `dist/app.js` conserva la autoridad sobre selección, guardado y Deshacer. El panel tiene su propio desplazamiento para mantener sus filtros visibles. La apariencia es compatible con Crystal Glass y modo oscuro.

Se probó con un perfil temporal de Electron: selección conjunta e individual, búsqueda, renombrado, edición de texto agrupado, lectura desde SQLite, dos pasos de Deshacer y exportación PNG. Los proyectos del usuario no se usaron para las pruebas de modificación.
