# Tecmilenio Designer para Windows

La aplicación conserva el editor Crystal Glass y ejecuta su servidor Node/SQLite en `127.0.0.1`. El [instalador para Windows 10 y 11 de 64 bits](../Instalador/README.md) selecciona x64 o ARM64 e incluye Electron y Node.js de esa arquitectura. Funciona sin conexión una vez descargado. Esta compilación se distribuye sin firma digital.

## Archivos que puedes conservar y modificar

**Configuración → Carpeta de proyectos** permite buscar una carpeta de Windows y elegirla como destino de los archivos `.tecmi`. También puedes abrirla en el explorador, actualizar sus archivos, buscarlos por nombre o archivo y ordenarlos por fecha o por nombre. Los archivos se muestran en una galería con miniaturas de su primera página. Puedes pulsar la miniatura o Abrir copia editable. Las vistas se generan al desplazarte, de una en una y a resolución reducida, sin modificar el lienzo. Se muestran documentos válidos `.tecmi`, `.unes` y JSON en el nivel principal de la carpeta; los archivos dañados o de control se omiten. **Abrir copia editable** importa un proyecto nuevo sin sobrescribir el archivo ni el diseño anterior. Para actualizar un archivo existente, utiliza Guardar y confirma su sustitución en el diálogo de Windows.

La carpeta elegida queda en `projectDirectory` dentro de `desktop-settings.json`. Elegirla no mueve la base de datos ni los respaldos, ni importa automáticamente todos los archivos. El guardado automático sigue en la biblioteca de Inicio; **Guardar diseño en un archivo** crea una copia portable en la carpeta elegida. El destino inicial es `%APPDATA%\Tecmilenio Designer\projects`. Una unidad externa desconectada muestra un error recuperable y permite elegir otra carpeta. Esta opción necesita la app de escritorio; el navegador conserva sus controles habituales para abrir y descargar archivos.

En **Archivo**, o **Inicio → Importar / respaldos**, encontrarás:

- **Guardar proyecto .tecmi**: guarda un archivo JSON legible, con todas las páginas, capas, fuentes propias, imágenes y fotos originales incluidas. Se puede editar en un editor de texto y volver a importar; no ejecuta código. Límite de 64 MB por archivo.
- **Abrir / importar proyecto**: acepta `.tecmi`, `.unes` y los JSON anteriores. Conserva el proyecto abierto antes de crear una copia independiente del archivo importado. También puedes abrir un `.tecmi` desde Windows o arrastrar elementos dentro del editor como antes.
- **Respaldar biblioteca**: crea una carpeta con proyectos, recursos, versiones, fuentes, plantillas y componentes. No incluye claves de API ni trabajos de IA.
- **Comprobar**: valida estructura y huellas SHA-256 de todos los archivos antes de recuperar datos.
- **Ver proyectos → Abrir copia**: recupera un solo diseño sin restaurar toda la biblioteca.
- **Restaurar como copias**: añade proyectos nuevos, conserva los actuales y genera un respaldo previo. Los nombres recuperados terminan en «restaurado» y sus referencias a recursos se adaptan a esta instalación.
- **Importar carpeta de respaldo / Copiar a otra carpeta**: permite llevar una biblioteca entre equipos mediante una carpeta completa, por ejemplo en una unidad externa. Elegir una carpeta de destino no mueve ni elimina respaldos anteriores.

Cada respaldo contiene:

```text
manifest.json                 Catálogo y huellas de integridad
control.json                  Etiqueta y notas editables
projects/<id>.json        Proyectos editables
versions/<id>/<revision>.json  Historial
assets/                       Imágenes y videos
fonts/                        Tipografías propias
components/                   Componentes reutilizables
templates/                    Plantillas
library.json                  Carpetas y marca
```

Puedes modificar libremente las etiquetas y notas en `control.json` o desde la interfaz. Para editar un diseño del respaldo, usa **Ver proyectos → Abrir copia** y guarda su archivo `.tecmi`. Este archivo independiente permite editar el JSON y volver a importarlo en cualquier instalación. Los JSON internos del respaldo dependen de su carpeta de recursos; la comprobación completa detecta archivos alterados. Para compartir un diseño con recursos incluidos, usa **Guardar proyecto .tecmi** en lugar de extraer solo el JSON interno de una carpeta de respaldo.

Los respaldos automáticos se comprueban al iniciar y cada 24 horas. Se crea una copia si cambió el contenido. No se elimina ningún respaldo automáticamente; gestiona el espacio desde su carpeta cuando ya tengas otra copia verificada.

## Datos y configuración

En Windows, los datos de esta edición se guardan en:

```text
%APPDATA%\Tecmilenio Designer\data\tecmi.sqlite
%APPDATA%\Tecmilenio Designer\backups\
%APPDATA%\Tecmilenio Designer\desktop-settings.json
%APPDATA%\Tecmilenio Designer\image-models\
```

`desktop-settings.json` es editable con la aplicación cerrada. Contiene `backupDirectory`, `imagePython`, `imageModelDirectory`, `port` y `bounds`. No guarda credenciales. Las actualizaciones y la desinstalación conservan esta carpeta de datos. No abras dos procesos diferentes contra la misma base de datos ni copies una base activa manualmente: utiliza los respaldos de la interfaz.

El puerto se elige al primer inicio y se conserva para mantener el origen de las copias locales del editor. Tras un fallo del servidor, la aplicación intenta recuperarlo y renovar la sesión. Si ese puerto está ocupado por otro proceso, se informa del problema sin abandonar los cambios locales. Ante un conflicto de versiones se conserva una copia de recuperación.

Antes de cerrar, se termina la edición de texto y se espera la escritura local duradera. Los cambios pendientes de red se recuperan al volver a abrir el mismo perfil. El historial de Deshacer/Rehacer tiene un presupuesto combinado de 32 MiB y 35 estados; conserva al menos un estado aunque un proyecto individual supere el presupuesto. Las colas de guardado retienen un estado activo y el último pendiente.

Inter y DM Sans se incluyen localmente con sus licencias OFL para que la interfaz y las exportaciones no dependan de Google Fonts. Las fuentes propias siguen incluidas en cada documento.

## Quitar fondo y proveedores de IA

El editor, los QR, el pincel manual y los ajustes fotográficos funcionan localmente. **Quitar fondo automático** requiere un entorno Python con `rembg[cpu]==2.0.67`, Pillow y el modelo `u2net.onnx`. Puedes seleccionar el ejecutable desde **Archivo → Configurar motor de quitar fondo** y la carpeta del modelo en `desktop-settings.json`. Reinicia la app después del cambio. El instalador no incluye un entorno Python ni descarga modelos por su cuenta. En el equipo de desarrollo se reutilizó el motor ya instalado y se copió el modelo a la carpeta del perfil.

La instalación no incluye `.env` ni claves de Google, OpenAI o Higgsfield. La IA necesita conexión y la configuración de su proveedor. No se activa facturación durante la instalación ni las pruebas internas.

## Desarrollo, pruebas e instalador

Desde la raíz del repositorio, con Node 24:

```powershell
npm ci
npm ci --prefix mcp
npm test
npm run test:smoke
npm run desktop
npm run desktop:build
npm run desktop:verify
```

`desktop:prepare` obtiene el ejecutable oficial de Node.js para la arquitectura de desarrollo y lo valida con SHA-256. `desktop:build` prepara los runtimes x64 y ARM64 y genera un único instalador NSIS en `desktop-release/`. `desktop:verify` comprueba las arquitecturas de Electron y Node.js, compara los recursos de ambos paquetes con el repositorio y registra el tamaño y el SHA-256 del instalador. Los directorios de compilación se excluyen de Git.

GitHub Actions instala y abre el editor en Windows x64 y Windows 11 ARM64 antes de publicar el mismo ejecutable en Releases.

Para convertir todos los diseños de una carpeta de respaldo verificada en archivos `.tecmi` independientes y un catálogo de control editable:

```powershell
node scripts/export-editable-projects.cjs "C:\ruta\backup-..." "C:\ruta\carpeta-nueva"
```

La salida debe ser una carpeta nueva; el comando no sobrescribe archivos existentes ni modifica la base activa. Genera `control-proyectos.json`, donde puedes llevar notas por proyecto. Ese catálogo no se importa como diseño.

La distribución pública requiere firma de código y un canal de actualizaciones firmado. Desde 1.1.2, **Configuración → Actualizaciones locales** permite revisar y aplicar cambios del repositorio vinculado, guardando el proyecto y creando un respaldo antes del reinicio. Los cambios del motor Electron requieren un instalador nuevo. No se descargan ni instalan actualizaciones remotas. Consulta [LOCAL-UPDATES.md](LOCAL-UPDATES.md).
