# Tecmilenio Designer 1.1.1 · Windows x64

Esta versión incorpora las colecciones de plantillas y la edición por bloques al instalador de escritorio, con Crystal Glass, modo oscuro y el formato de proyectos existente.

## Novedades

- 53 plantillas en la galería: 12 composiciones editoriales y sociales y 5 propuestas con fotografía, collage, texturas y tipografía expresiva, además de las 36 anteriores.
- Fuentes Allura y Barlow Condensed Black incluidas con sus licencias y fuentes portátiles en los diseños.
- Bloques de capas con miniaturas reutilizadas, búsqueda por nombre y contenido, filtros por tipo y estado y selección múltiple.
- Grupos desplegables y selección de miembros individuales sin desagrupar.
- Edición de texto desde el bloque, renombrado, enfoque y compatibilidad con Deshacer.
- Alt + clic para elegir elementos superpuestos sin iniciar un arrastre.
- Paquetes JSON de contenido importables sin reconstruir el instalador.

Consulta [la guía de bloques](LAYER-BLOCKS.md), [la colección creativa](CREATIVE-DESIGN-COLLECTION.md) y [la auditoría de estilos](TEMPLATE-STYLE-AUDIT.md).

## Compilar y verificar

En Windows x64 con Node 24 o posterior:

```
npm ci
npm test
npm run test:smoke
npm run desktop:build
```

El instalador se genera como `desktop-release/Tecmilenio-Designer-1.1.1-Windows-x64-Setup.exe`. La verificación compara el editor, las fuentes y los documentos y miniaturas del catálogo con el código fuente; valida los paquetes y comprueba la exclusión de datos privados y credenciales. El manifiesto incluye versión, SHA-256 y cantidad de plantillas.

## Actualizar sin perder proyectos

Crea y verifica un respaldo antes de instalar, cierra el editor mediante su guardado normal e instala sobre la ubicación existente. El perfil de usuario, los proyectos, los respaldos y el contenido local permanecen fuera del directorio del programa. No se usa el desinstalador ni se reemplaza la biblioteca.

La distribución compilada usa sus recursos incluidos. La ruta del repositorio local puede conservarse en Configuración para futuras sesiones de desarrollo; el modo local se puede volver a habilitar cuando se quiera probar código nuevo.

Este instalador mantiene el estado de distribución interna sin firma de las versiones anteriores.
