# Colección visual: fotografía, collage y tipografía

Esta colección responde a las referencias visuales aportadas por el usuario el 27 de octubre de 2026. Corrige una colección anterior demasiado geométrica, usando fotografías con recorte, materiales, superposición, tipografía manuscrita y títulos de gran escala. Las composiciones son originales y se generan como documentos nativos de UNES, no como una captura del diseño completo.

## Plantillas

| Nombre | Estilo | Capas |
|---|---|---:|
| Naturaleza · Un futuro vivo | Paisaje fotográfico delante de texto y rama independiente | 10 |
| Creatividad · Ideas sin límites | Nubes suaves, manuscrita y serif editorial | 10 |
| Tradición · Entre flores y recuerdos | Collage festivo y nueve letras con sus papeles independientes | 24 |
| Proyecto · Ideas que conectan | Mezclilla, papel rasgado y tipografía contrastante | 9 |
| Bienestar · Cultiva tu calma | Botánica recortada y composición editorial | 9 |

Los textos, formas, letras y recortes colocados como capas se pueden editar, mover y reemplazar desde el lienzo. Las texturas de nubes, mezclilla y el marco del collage son imágenes: sus detalles internos no son objetos independientes. No se utiliza una imagen plana para representar toda la plantilla.

## Recursos y procedencia

Los cinco PNG de `dist/template-gallery/visual-assets/` fueron creados con la herramienta integrada de generación de imágenes. No se descargaron imágenes ni plantillas de Canva. El paisaje y la rama incluyen transparencia real.

Prompts finales utilizados (resumen de producción, todos sin texto, logos ni marcas de agua):

- `nature-hills.png`: recorte fotográfico panorámico de colinas verdes con musgo y pasto, luz suave, cielo transparente y profundidad natural, horizontal 3:2.
- `muertos-collage.png`: fondo horizontal de papel violeta con un marco artesanal de cempasúchil, calaveritas, velas, pan de muerto y papel picado; centro despejado para tipografía editable.
- `denim-collage.png`: fondo horizontal scrapbook con damero azul y crema, papel rasgado, gran pieza central de mezclilla índigo y cinta rosa; centro despejado.
- `botanical-cutout.png`: rama fotográfica de eucalipto y helecho con textura real, composición diagonal orgánica y fondo transparente.
- `ethereal-clouds.png`: fondo horizontal azul cielo con nubes desenfocadas lavanda y periwinkle, luz satinada, grano leve y centro claro para textos.

Tipografías incorporadas como fuentes portátiles dentro de los textos:

- [Allura, Google Fonts](https://github.com/google/fonts/tree/main/ofl/allura), licencia OFL en `dist/fonts/Allura-OFL.txt`.
- [Barlow Condensed Black, Google Fonts](https://github.com/google/fonts/tree/main/ofl/barlowcondensed), licencia OFL en `dist/fonts/BarlowCondensed-OFL.txt`.

Los archivos originales de fuente se conservan sin modificaciones. Los proyectos llevan sus fuentes incrustadas y no dependen de Google Fonts en línea.

## Integración y mantenimiento

`node scripts/build-creative-collection.cjs` genera los cinco documentos, antepone sus entradas al catálogo y construye `dist/packs/creative-editorial.json`, un paquete portable importable sin compilar el instalador. El catálogo pasa de 48 a 53 plantillas. Las propuestas anteriores permanecen disponibles.

La galería admite únicamente PNG locales en la carpeta específica `visual-assets`, además de las rutas previamente permitidas. Sigue rechazando rutas externas o archivos fuera de las carpetas autorizadas.

Las miniaturas y muestras se renderizan con el motor real de UNES. En las pruebas con perfil temporal se abrió cada plantilla desde la galería, se editó un texto, se guardó y volvió a leer desde el backend, se restauró el texto y se exportó el diseño a PNG. Esto no modifica los proyectos existentes del usuario.
