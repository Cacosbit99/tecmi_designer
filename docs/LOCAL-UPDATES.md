# Actualizaciones locales · Windows 1.1.2

En la app de escritorio, abre **Configuración → Actualizaciones locales**. El mismo panel aparece en **Archivo → Actualizaciones de la aplicación**.

1. Vincula el repositorio local de Tecmilenio Designer si aún no está seleccionado y reinicia normalmente para activarlo.
2. Pulsa **Buscar cambios locales**. Se comparan huellas SHA-256 del código en ejecución y del repositorio, aunque ambos tengan el mismo número de versión.
3. Para cambios del editor, recursos, backend o MCP, pulsa **Guardar, respaldar y reiniciar**. Primero se confirma el guardado en disco y servidor. Después el servidor crea un respaldo de la biblioteca; si falla, no se inicia el reinicio.
4. El proceso principal vuelve a comprobar la huella después del respaldo. Si alguien modificó el código durante la preparación, exige una nueva revisión. El cierre habitual confirma de nuevo el guardado antes de reiniciar el proceso de Electron y su servidor.
5. El archivo editable `local-update.json` del perfil registra la huella, versión y respaldo utilizados. Solo se marca como aplicado cuando el siguiente arranque verifica que está ejecutando la huella preparada.

Los cambios de Electron, preload, motor de renderizado, icono Windows, configuración de empaquetado o dependencias necesitan un instalador nuevo. El panel los identifica y no simula una actualización local. `desktop/prepare.cjs` genera un manifiesto de la compilación que se empaqueta junto al motor; no contiene claves ni proyectos.

No se descarga código, no se hace `git pull`, no se accede a GitHub ni se publican versiones automáticamente. No hay servicios de nube ni facturación. El repositorio vinculado y las dependencias deben ser locales y estar preparados. Para regresar al código del instalador, usa **Contenido y desarrollo local → Usar versión instalada** y cierra y abre la aplicación.

Los datos, proyectos, modelos de quitar fondos, carpetas de proyectos y respaldos permanecen en el mismo perfil fuera del directorio de instalación. Los paquetes de contenido JSON conservan su actualización independiente, sin reiniciar ni compilar el instalador.

## Distribución interna

`npm test`, `npm run test:smoke` y `npm run desktop:build` validan y preparan el instalador. La versión 1.1.2 integra el panel de actualización, identidad Ala modular azul, tema Grafito y los cambios locales de servicios y proyectos. El instalador continúa siendo una distribución interna sin firma; no se ha activado un canal público remoto.
