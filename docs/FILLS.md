# Sólidos y degradados

Abre **Elementos → Sólidos y degradados**, **Herramientas → Formas → Crear sólido / Crear degradado**, o **Relleno** en la barra contextual al seleccionar texto o formas. Para el fondo, usa **Herramientas → Lienzo → Fondo sólido o degradado**. El panel flotante permite seguir seleccionando en el lienzo.

- Elige **Nuevo elemento**, **Selección** o **Fondo del lienzo**. Los elementos nuevos admiten rectángulo, círculo o elipse con ancho y alto editables.
- Usa un sólido con color hexadecimal o un degradado lineal/radial. Hay doce colores y diez presets; los degradados admiten entre dos y cinco colores, posición y opacidad por color.
- Ajusta dirección, centro radial y opacidad total. Invierte los colores o añade paradas intermedias. Los controles muestran una vista previa en el lienzo; al soltar se guarda un cambio. Cerrar o pulsar Escape descarta una vista previa sin guardar.
- Los fondos se insertan detrás del contenido y se identifican como capas de fondo. Las capas bloqueadas requieren desbloquearse desde Capas. La selección puede combinar texto y formas; las fotos se conservan.
- Todos los rellenos siguen editables, se guardan en `.unes` y conservan Deshacer. Copiar/pegar estilo incluye el tipo, la dirección, las transparencias y las paradas del degradado.

La representación usa `color`, `gradient` y `gradientOptions` para conservar compatibilidad con los proyectos de dos colores existentes. Las opciones nuevas son `kind`, `cx`, `cy` y `stops: [{offset,color,opacity}]`; conservan los campos previos `angle`, `startOpacity` y `endOpacity`. El mismo cálculo se utiliza en CSS, Canvas y SVG, incluido texto curvo. Las exportaciones PNG/JPG/PDF usan el motor Canvas y el MCP valida también las opciones nuevas. No se requieren APIs ni generación de imágenes.
