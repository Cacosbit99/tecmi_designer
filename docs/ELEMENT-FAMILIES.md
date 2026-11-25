# Familias de elementos editables

Las familias esenciales incluyen **42 elementos nativos**: las 18 figuras de las tres familias anteriores y 24 nuevas figuras, seis por familia. Las fotografías, gráficos PNG y recursos de Biblioteca siguen disponibles por separado y no se convierten en figuras planas al insertar estas familias.

La sección **Elementos → Iconos** añade otros **84 presets vectoriales** repartidos en Educación, Ciencia, Comida, Publicidad, Marketing, Redes sociales y Tecnología. Consulta [Iconos Studio](ICONOS-STUDIO.md) para su uso y generación.

| Familia | Seis elementos |
|---|---|
| Gastronomía | Hamburguesa, pizza, café, cubiertos, chef y delivery |
| Marketing y redes | Megáfono, móvil, conversación, oferta, estadísticas y favorito |
| Educación | Libro abierto, birrete, ciencia, idea, diploma y lápiz |
| Negocios | Tienda, carrito, bolsa de compra, ticket, tarjeta de pago y paquete |
| Tecnología | Monitor, servidor, wifi, código, teclado y conexión |
| Naturaleza | Hoja, flor, sol, gota, árbol y brote |
| Celebraciones | Regalo, pastel, globos, entrada, brindis y banderines |

## Encontrar, ampliar y configurar

- Usa **Buscar elementos** para buscar nombres, temas, familias o etiquetas. No hace falta escribir acentos y puedes combinar palabras.
- **Editables** muestra las familias por capas. Los temas se comparten con el resto del catálogo; al elegir fotos, formas o videos, las familias dejan de ocupar espacio en esos resultados.
- Cada categoría se puede contraer. **Ver todo** amplía una familia a cuadrícula; **Vista compacta** regresa a sus seis tarjetas horizontales.
- En **Tamaño**, conserva el original o elige un ancho de inserción. Activa **Color de acento** para cambiar el color principal de la figura sin eliminar sus colores de contraste.
- Pulsa el elemento para añadir una copia como grupo. Todas sus formas y colores siguen editables desde Capas, y se puede volver al estado anterior con Deshacer.
- **Recientes** incluye las figuras de familias que has insertado. Los filtros y las preferencias del catálogo no alteran los proyectos guardados.

## Paquetes y actualización

Las cuatro familias nuevas están en `dist/packs/extended-families.json`. `node scripts/build-extended-families.cjs` las regenera con rectángulos, elipses, rotaciones y capas independientes. No necesita proveedores de IA, credenciales ni facturación.

Los paquetes admiten metadatos opcionales `family`, `tags`, `style`, `palette` y `configurable: {color, size}`. El servidor los valida y los expone en el catálogo; los paquetes anteriores siguen siendo compatibles. Cada recurso conserva su identificador dentro de su paquete.

El contenido puede importarse desde **Contenido** como JSON sin reconstruir el instalador. Las definiciones se cachean por tamaño y fecha de modificación, y se invalidan al importar o cambiar un archivo. Las miniaturas se generan al entrar en pantalla y se reutilizan al buscar o expandir categorías; el editor mantiene límites para las definiciones y las miniaturas en memoria.

Las pruebas cubren las siete familias, inserción con IDs independientes, conservación de la fuente, búsqueda, filtros, ampliación, color/tamaño, carga diferida, cache e invalidación. No usan la biblioteca real del usuario.
