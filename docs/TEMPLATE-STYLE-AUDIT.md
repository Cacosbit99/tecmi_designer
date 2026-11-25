# Auditoría de estilos y colección editable UNES

Fecha de revisión: 27 de octubre de 2026.

## Alcance y evidencia

Se revisaron catálogos públicos y publicaciones oficiales de Canva. Las páginas muestran estilos, ejemplos y tendencias de búsqueda; no ofrecen en estas referencias un ranking verificable de las plantillas individuales más usadas. La selección es editorial, basada en patrones visibles, no una lista de «las 12 plantillas más populares».

Fuentes primarias:

- [Colección de tendencias 2025](https://www.canva.com/collections/design-trends-2025/): composiciones con tipografía destacada y estructura geométrica.
- [Carruseles](https://www.canva.com/templates/s/carousel/): secuencias de consejos, pasos numerados y páginas con identidad compartida.
- [Presentaciones para redes sociales](https://www.canva.com/presentations/templates/social-media/): variantes minimalistas y de marketing con retículas claras.
- [Informe de tendencias 2026](https://www.canva.com/newsroom/news/design-trends-2026/): interés en enfoques editoriales, paletas contenidas y tipografía expresiva, entre otras tendencias.

Se adaptaron principios generales de jerarquía, espacio, ritmo, contraste y organización por páginas. No se descargaron archivos de plantillas de Canva ni se reprodujeron diseños específicos. Las composiciones, textos y geometría de esta colección son originales de UNES; las fotografías se reutilizan de los recursos generados que ya tenía el proyecto.

## Plantillas incorporadas

| Categoría | Plantilla UNES | Patrón aplicado | Páginas |
|---|---|---|---:|
| Gastronomía | Mesa · Editorial gastronómico | Serif, aire y fotografía protagonista | 1 |
| Gastronomía | Menú · Orgánico serif | Retícula de secciones y precios alineados | 1 |
| Gastronomía | Antojo · Promoción retro | Tipografía editorial, colores cálidos y producto recortado | 1 |
| Educación | Admisiones · Futuro editorial | Jerarquía institucional y foto con marco editable | 1 |
| Educación | Taller · Imagina y crea | Bloques modulares y contraste de color | 1 |
| Marketing | Carrusel · 4 ideas para crecer | Pasos numerados, composición consistente y cierre | 4 |
| Marketing | Marca · Menos ruido | Identidad sobria y retícula de muestras | 1 |
| Presentaciones | Presentación · Crecer con propósito | Portada, metodología modular y llamada final | 3 |
| Eventos | Evento · Noche creativa | Titular grande y etiqueta con rotación | 1 |
| Eventos | Webinar · Del brief a la idea | Contraste oscuro y secuencia visual | 1 |
| Inmobiliaria | Hogar · Tu nuevo comienzo | Ilustración geométrica completamente editable | 1 |
| Bienestar | Bienestar · Vuelve a ti | Paleta orgánica, serif y formas botánicas | 1 |

Total: **12 plantillas y 17 páginas**. Los datos de contacto, fechas y precios son contenido de ejemplo para personalizar.

## Integración

- Los documentos nativos están en `dist/template-gallery/style-*.json` y las miniaturas en los PNG correspondientes.
- Se añadieron al catálogo existente, que pasa de 36 a 48 plantillas; permanecen sus categorías y filtros anteriores.
- `dist/packs/design-styles.json` contiene la misma colección con los recursos incrustados. Se puede importar desde Contenido sin reconstruir el instalador.
- En modo local de Codex, guardar y recargar la interfaz actualiza la galería. Los paquetes se actualizan desde Contenido. La siguiente compilación incluirá estos archivos de `dist` automáticamente.
- Cada importación crea una copia independiente, conservando el diseño anterior. Los textos, formas, marcos y páginas siguen siendo editables. No hay capturas planas utilizadas como plantilla.

## Comprobaciones

Se verificó el esquema de todos los documentos, los identificadores de sus páginas, la resolución de imágenes y la conservación de las capas al guardar y volver a leer cada proyecto. Las 17 páginas se renderizaron con el motor de la aplicación en un perfil temporal, sin modificar la biblioteca del usuario. Las miniaturas PNG proceden de ese mismo motor. La presentación y el carrusel conservan sus tres y cuatro páginas, respectivamente.

`node scripts/build-style-collection.cjs` regenera documentos, catálogo y paquete. Las miniaturas deben regenerarse con el renderizador de UNES si se cambia el diseño.
