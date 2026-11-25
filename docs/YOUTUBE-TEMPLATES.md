# Miniatura de YouTube

Siete plantillas originales inspiradas en la composición de las referencias: retrato recortado, tipografía condensada grande y palabras destacadas con bloques de color. No son capturas ni plantillas descargadas de Canva. Los retratos son personajes ficticios generados con IA.

| Plantilla | Estilo |
|---|---|
| 01 · Deja de perder clientes | Negocios, azul eléctrico, marco y brillo |
| 02 · Lo que nadie te cuenta | Creador, textura oscura y rótulo amarillo |
| 03 · Nuevas ideas en 5 minutos | Ámbar, título inclinado y flecha editable |
| 04 · Esto lo hizo una IA | Violeta, menta, degradado de texto y destellos |
| 05 · Antes y después | Comparativa bicolor, dos retratos y ajustes de saturación |
| 06 · Haz crecer tu dinero | Verde, gráfico por capas y acento lima |
| 07 · Aprende en 10 minutos | Tutorial, rojo y papel crema |

Formato: **1280 × 720 (16:9)**. Todas las capas están desbloqueadas. Se pueden modificar textos, imágenes, colores, fuentes, sombras y posiciones. La fuente Barlow Condensed Black se incorpora en las capas de título con su licencia OFL disponible en `dist/fonts/BarlowCondensed-OFL.txt`. Las fotos conservan transparencia real y pueden sustituirse desde el lienzo; los rótulos y flechas usan formas y textos nativos.

## Dónde encontrarlas

En **Inicio → Plantillas → Miniatura de YouTube**, o en **Plantillas → Explorar galería por temas** seleccionando ese tema. Importar crea un proyecto nuevo y conserva el trabajo anterior. Cada propuesta está registrada una vez en el catálogo principal; el panel de paquetes evita repetir sus tarjetas.

## Paquete y MCP

`dist/packs/miniatura-youtube.json` es un paquete portable con las siete definiciones y los recursos embebidos (menos de 32 MB). Se puede importar con **Contenido → Importar paquete JSON** o con la nueva herramienta MCP `unes_import_content_pack({pack})`. `unes_list_content_packs` confirma la familia y sus siete entradas sin devolver las imágenes. La escritura reutiliza la validación y el historial del backend; no modifica proyectos existentes. El transporte stdio reserva un máximo de 40 MB para admitir el sobre de un paquete de hasta 32 MB.

Las versiones nativas de galería están en `dist/template-gallery/youtube-*.json`; sus PNG vecinos son vistas previas generadas por el motor real del editor. Los retratos originales y la textura están en `dist/template-gallery/assets/youtube-*.png`. `scripts/build-youtube-templates.cjs` regenera documentos, metadatos y paquete; `--register` actualiza el catálogo cuando existen las siete vistas previas.

Los cuatro recursos raster se generaron con la herramienta integrada de generación de imágenes. Sus prompts están en `docs/YOUTUBE-ASSET-PROMPTS.json`. La composición final se construyó con capas nativas y se instaló mediante MCP stdio.
