# Iconos Studio · Tecmilenio Designer 1.5

84 iconos originales y editables, organizados en siete familias de 12: Educación, Ciencia, Comida, Publicidad, Marketing, Redes sociales y Tecnología. Complementan las colecciones y gráficos existentes.

![Las siete familias exportadas por el editor](images/iconos-studio-catalogo.png)

En **Elementos → Iconos**, elige una familia o busca por nombre y tema. Los iconos también aparecen en Editables y en la búsqueda general. **Opciones al insertar** permite ajustar tamaño y color de acento. Pulsa un icono para incorporarlo como grupo; puedes desagruparlo y editar sus partes desde Capas. Cada inserción crea identificadores nuevos y admite Deshacer, guardado y exportación habituales.

Los diseños usan dos o tres capas vectoriales nativas por icono, con trazados propios y sin imágenes externas, fuentes de símbolos, marcas de redes sociales ni proveedores remotos. No requieren claves ni descargas. Las miniaturas reutilizan la carga diferida y caché del catálogo existente.

El paquete está en `dist/packs/icon-presets.json`. El generador determinista `node scripts/build-icon-presets.cjs` lo regenera y valida con el esquema del programa. Los originales de las otras colecciones permanecen intactos.

La pestaña muestra las familias con botones en escritorio y un selector compacto en Studio Touch, conservando cuadrículas de tres columnas. El paquete se distribuye con el repositorio local vinculado; puede instalarse también mediante Contenido → Importar paquete JSON.
