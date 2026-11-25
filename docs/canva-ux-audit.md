# Revisión de ayudas de composición

Revisión: 24 de octubre de 2026. Alcance: patrones públicos de experiencia de diseño; no se ha copiado código de Canva ni se pretende equivalencia con todo el producto.

## Referencias oficiales

- [Añadir, bloquear y quitar guías](https://www.canva.com/help/adding-and-removing-guides/): las guías ayudan a distribuir elementos; Canva ofrece cuadrículas y columnas, además de reglas con medidas del documento.
- [Revisar diseños antes de imprimir](https://www.canva.com/en_gb/help/proof-designs-print/): recomienda comprobar márgenes, fuentes, resolución y páginas. La zona segura orienta la colocación del contenido importante.

## Lo que Tecmilenio Designer ya resuelve

El editor dispone de cuadrícula, ajuste y guías inteligentes con distancias, selección por marco/lazo y selector para objetos superpuestos; controles de zoom, encuadre de selección y recorrido con Espacio; vista general de páginas y presentación con animaciones. Las capas, máscaras, componentes y plantillas siguen siendo editables. Duplicar estos controles añadiría ruido.

## Complemento incorporado

**Área segura y márgenes** es una ayuda visual opcional dentro de la barra del lienzo y de Herramientas → Lienzo. Permite ajustar por separado los márgenes laterales y verticales entre 0 y 25 %, usar referencias de 3, 5 u 8 % y mostrar ejes centrales. La lectura muestra también la medida en píxeles del margen y del interior.

Las guías inteligentes actuales aparecen al mover para alinear objetos; la cuadrícula repite una trama. El área segura, en cambio, ofrece una referencia continua para mantener textos y logotipos apartados de los bordes. Se omiten reglas permanentes para conservar un espacio de trabajo compacto.

Los porcentajes siguen automáticamente el tamaño CSS del lienzo: zoom, encajar, ampliar espacio y redimensionar no requieren recalcular capas. Al cambiar de página se actualizan las medidas del panel. El complemento no escribe en el documento, almacenamiento, backend ni historial; las preferencias viven en la sesión abierta y las ayudas no aparecen en vista previa o exportaciones. Tampoco modifican el comportamiento del ajuste existente.

Esta referencia no garantiza áreas seguras oficiales de una red social ni añade sangrado de imprenta, CMYK, marcas de corte o comprobación automática de resolución. Esas capacidades exigen un alcance y pruebas de exportación propios.

## Integración y validación

- Cargar `design-aids.css` al final de los estilos y `design-aids.js` después de `workspace-experience.js` y de la galería de herramientas. Se conecta al editor mediante `UnesEditor.ready`, `document()` y el evento `unes:document`; el registro en `UnesTools` es opcional.
- La capa visual es un hijo directo de `#artboard`, separado de `#layerSurface`, con `pointer-events: none`, oculta al inicio y sin relación con el renderizador de exportación que recorre el documento.
- `tests/design-aids.test.cjs` verifica límites y medidas de márgenes, cambio de tamaño/página, controles y cierre, montaje idempotente y ausencia de cambios sobre capas. El zoom no provoca lecturas adicionales del documento ni renderizados.

## Siguientes mejoras acotadas

Como trabajo posterior: guías individuales editables solo si se necesitan en composiciones complejas; comprobación explícita de resolución de fotos; atajos visibles y accesibles en un panel de ayuda. Ninguna de estas funciones se anuncia como implementada por este complemento.
