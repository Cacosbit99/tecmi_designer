# Tecmilenio Designer 1.1.4 · Windows x64

Esta actualización reúne la barra superior y las herramientas del lienzo,
la configuración unificada y la edición directa desde el lienzo o el bloque.

## Cambios

- Barra de Archivo, Editar, Redimensionar y configuración con iconos, y barra
  contextual para texto, fotos y selecciones múltiples.
- Engranaje único para proyecto, archivos, apariencia y servicios locales.
  La barra nativa de Windows queda oculta y se puede consultar con Alt.
- Tamaños predefinidos y personalizados; adaptación proporcional, recorte o
  cambio del lienzo, para la página actual o todas las páginas, con Deshacer.
- Doble clic o Enter para editar texto sobre el lienzo, con un campo legible
  durante la escritura de textos curvos, degradados o con volumen.
- Editor de texto dentro de cada bloque, con Guardar, Cancelar y En lienzo.
- Menú de clic derecho con iconos para editar, renombrar, duplicar, agrupar,
  ordenar, alinear, controlar visibilidad y bloqueos y eliminar.
- Las operaciones conservan el historial, la selección, los formatos y las
  restricciones de las capas bloqueadas. Los campos conservan su menú de texto.

## Empaquetado

`npm run desktop:build` prepara el runtime y genera
`desktop-release/Tecmilenio-Designer-1.1.4-Windows-x64-Setup.exe`.
La verificación compara los módulos del editor con su fuente e incluye los
recursos nuevos de edición, menú contextual y redimensionamiento.
`--desktop-smoke`, con `UNES_DESKTOP_TEST_PROFILE` en una carpeta nueva,
comprueba el paquete sin depender del repositorio local vinculado.

La validación de esta versión pasó 353 pruebas de la aplicación, incluida la
exportación real a PDF y PNG, y 8 del adaptador MCP. La prueba interna de
guardado, recuperación y reinicio usó una base aislada y cero llamadas a
proveedores externos.

En este equipo, la prueba del ejecutable empaquetado pasó con
`--desktop-smoke --disable-gpu`: cargó el editor y terminó con código cero.
La ejecución con GPU cargó correctamente los módulos, pero se atascó al salir.
El parámetro de la prueba no cambia la configuración guardada del usuario.

El instalador actualiza la ubicación existente. Los proyectos, versiones,
recursos, respaldos y ajustes permanecen en el perfil de usuario. La
distribución sigue siendo interna y sin firma, sin canal de publicación remoto.
