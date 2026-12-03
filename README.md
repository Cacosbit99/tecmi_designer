# Tecmilenio Designer 1.7.0

Estudio de diseño por capas para crear presentaciones, carteles, infografías y piezas para redes. Inicio reúne proyectos, plantillas, biblioteca y marca. El editor conserva el lienzo, sus herramientas de edición y el flujo de exportación.

Usa un perfil local propio en Windows y un identificador de aplicación propio en Android. Los archivos nuevos se guardan como `.tecmi`. La función de importación también admite archivos editables anteriores `.unes` y proyectos JSON. Consulta [Archivos y respaldo en Windows](docs/WINDOWS.md) para mover una biblioteca entre instalaciones.
La versión 1.7 añade 200 iconos PNG y 10 plantillas editables. Consulta el [resumen de la biblioteca](docs/ICONOS-V17.md). La [landing de descargas](landing/README.md) muestra la versión, los instaladores publicados y el contador de descargas ([resumen de la fase 2](docs/LANDING-V17.md)).

El [contenido local y el modo Codex](docs/LOCAL-CONTENT.md) permiten gestionar recursos y probar una copia del editor. El [manual de funciones](docs/FUNCIONES.md) describe las herramientas incluidas.

## Lo que funciona

- Lienzo 16:9, 9:16 y 1:1, con zoom y guías.
- Capas de texto, formas, imágenes y video; arrastrar, redimensionar, ocultar, bloquear, duplicar, ordenar y editar propiedades.
- Historial deshacer/rehacer, guardado local, apertura y descarga de proyecto JSON, exportación PNG.
- Bloques de idea, generación de imagen, edición de imagen, generación de video y composición. Cada resultado de API válido se agrega como nueva capa. El orden de los bloques define el flujo y la capa recién generada alimenta el siguiente bloque.
- Galería de plantillas editables para miniatura, cartel y redes; estilos rápidos de texto; paleta de marca Tecmilenio; controles contextuales de capa y arrastrar archivos al lienzo.
- Arrastrar elementos, textos, plantillas y recursos a una posición del lienzo; carga de varios archivos; reordenar capas y bloques por arrastre.
- Pegar imágenes PNG, JPG o WEBP desde el portapapeles con Ctrl+V sobre el editor: se agregan al lienzo y, cuando está disponible, a la biblioteca. El pegado de texto conserva su comportamiento habitual.
- Selección múltiple con Shift + clic; mover, duplicar, eliminar o colorear varias capas a la vez. Ctrl+A selecciona las capas visibles y desbloqueadas; Ctrl+D duplica la selección.
- Rotación, alineación al lienzo, ajuste al centro, cambio de tamaño con proporción, encuadre de medios, dimensiones personalizadas y exportación JPG/PNG con transparencia del fondo del documento.
- Guardado en IndexedDB con lectura de proyectos locales anteriores y respaldo a localStorage cuando IndexedDB no está disponible.
- Interfaz Crystal Glass con paneles translúcidos, reflejos suaves, contraste de lectura, foco visible y acceso a paneles desde pantallas pequeñas.

## Inicio, proyectos y biblioteca — 0.7

Inicio reúne documentos con vistas previas, búsqueda, creación, apertura, duplicado, cambio de nombre y eliminación. La biblioteca permite subir PNG/JPG/WEBP/MP4, crear carpetas, mover y renombrar recursos y añadirlos a cualquier proyecto. Los datos se guardan en SQLite en `data/tecmi.sqlite`, fuera de Git.

El editor conserva el guardado local y agrega guardado en servidor, control de conflictos entre pestañas y las últimas 30 versiones de cada proyecto. Un conflicto conserva la copia local y permite guardar un nuevo proyecto. Las plantillas propias y la configuración de marca también persisten. La descarga JSON incorpora los recursos del servidor para transferir el proyecto a otra instalación.

## Proveedores y modelos

Cada bloque ofrece modelos compatibles con su función. El backend valida la combinación y conserva el trabajo y su resultado. Gemini reintenta únicamente solicitudes de texto rechazadas con HTTP 503, hasta dos veces con espera creciente y cancelable. No cambia automáticamente de proveedor ni repite imágenes, vídeos, errores de cuota o solicitudes que agotan el tiempo de espera.

- **AI Horde:** imagen y edición con Stable Diffusion; opción anónima compartida.
- **Google Gemini:** texto con Gemini 3.1 Flash Lite / 3.8 Flash, imagen y edición con Nano Banana 2.1 / Gemini 3.1 Flash Image, video con Gemini Omni 1.1 Flash.
- **OpenAI:** imagen y edición mediante GPT Image 2.5 Flare / Sunburst. Desactivado hasta configurar su clave.
- **Higgsfield:** generación de imagen con SOUL V2 Standard. Otros modelos de Higgsfield requieren adaptadores específicos.

El catálogo indica si existe una clave; no garantiza saldo, cuota o acceso del proveedor. Las credenciales se leen exclusivamente del servidor. Configurarlas no activa facturación. Google Omni y los modelos de imagen pueden requerir cuota de pago. La prueba real del 20 de octubre de 2026 fue de texto con Gemini 3.1 Flash Lite y una cuenta Free tier.

## Ejecutar en este equipo

Requiere Node.js 24 o posterior.

```sh
npm ci
npm start
```

Abrir `http://127.0.0.1:8765/`. La aplicación escucha exclusivamente en loopback y es un espacio local para una persona. Las dos cuentas de GitHub comparten el código; los datos de trabajo no se sincronizan entre equipos.

Consulta `.env.example` para configurar las credenciales en `.env`, excluido de Git. Reinicia el servidor después de cambiarlas.

`npm test` comprueba el editor, la API en un puerto temporal, la persistencia, los conflictos, la biblioteca, las versiones, los trabajos y el flujo de interfaz con JSDOM. OpenAI/Higgsfield y las salidas de imagen/video de Google se validan con respuestas controladas; no se afirma una generación real con esos modelos.

`dist/` también funciona en modo estático con funciones locales. Para respaldar los documentos, utiliza la interfaz de archivos y respaldos.

Más detalles en [BACKEND.md](docs/BACKEND.md).

## Estudio de flyers

En **Plantillas** hay cuatro composiciones de publicidad: academia, producto, evento y servicios. Crean proyectos separados y conservan textos, formas e imágenes como capas editables.

**Diseñar con una idea** ofrece composición local sin API, o Gemini para proponer textos, colores y uno de los cuatro estilos. La opción local usa la descripción como titular; no se presenta como generación con IA. Puede reutilizar la imagen seleccionada del lienzo. El generador crea un documento editable, no una imagen plana.

En **Editar estructura del lienzo · JSON**, usa **Leer lienzo actual**, modifica la escena y pulsa **Aplicar al lienzo**. Se valida el esquema del editor y el cambio se puede deshacer. No ejecuta JavaScript ni código devuelto por modelos. Las modificaciones visuales se reflejan al volver a leer el lienzo. **Ampliar lienzo** oculta el flujo mientras editas publicidad.

El logotipo incluido es PNG transparente. AI Horde admite colas largas sin cancelar por un número fijo de consultas; la cancelación explícita sigue disponible.

## Herramientas de composición

- **Herramientas → Código QR**: enlaces web, WhatsApp con mensaje, correo y texto. Generación local con `qrcode-generator` (MIT), sin API ni facturación. Conserva cuatro módulos de margen y valida contraste. Selecciona el QR para editar su contenido. Los códigos son estáticos: editar el diseño no cambia un QR ya impreso.
- **Herramientas → Encuadrar foto**: ampliación y desplazamiento horizontal/vertical; activa el arrastre para mover la imagen dentro del marco. Escape termina el modo y Restablecer recupera el encuadre. La imagen original permanece intacta.
- **Herramientas → Degradado**: dos colores, transparencia independiente de cada extremo y ángulo. Incluye una transición oscura a transparente.
- **Herramientas → Texto avanzado**: interlineado, espaciado de letras, cursiva, subrayado y alineación; se combina con las fuentes y la edición directa existentes.

Los cambios admiten Deshacer, persistencia y exportación PNG/JPG/PDF. Las vistas previas del servidor usan medición tipográfica aproximada; la exportación usa las fuentes cargadas en el navegador. `dist/vendor/` incluye la biblioteca QR para funcionar sin CDN; las pruebas decodifican los códigos con `jsqr` de forma independiente.

## Referencias técnicas

- [Konva](https://github.com/konvajs/konva) — referencia para una futura evolución del motor de lienzo; MIT. Esta primera versión usa DOM y Canvas 2D propios y no copia código de Konva.
- [ComfyUI](https://github.com/Comfy-Org/ComfyUI) — referencia para flujos por nodos y posible proveedor externo. No se incorpora su código GPL en este repositorio.
- [REA](https://github.com/morluto/rea) — herramienta de ingeniería inversa ejecutada durante la revisión del prototipo. Véase `docs/REA_FINDINGS.md`. Es una herramienta de desarrollo, no un componente del editor publicado.
- [Canva: edición y diseño](https://www.canva.com/help/editing-designing/) — referencia funcional para plantillas, elementos, texto, archivos, guías y capas; se implementó una interfaz propia.


## Edición de fotos sin destruir el original

Selecciona una imagen del lienzo y abre **Herramientas → Editar foto**. Brillo, contraste y saturación se guardan como ajustes reversibles de 0 a 200 % (100 % es neutro), incluidos en la exportación y la vista previa. **Restablecer ajustes** conserva el encuadre y el recorte de fondo. **Restaurar fondo** recupera los píxeles originales conservando los ajustes. **Restaurar foto original** también restablece color y encuadre. Todos estos cambios permiten deshacer.

Para instalar el motor de recorte local una vez, ejecuta `npm run setup:images` con Python 3.11 disponible. Instala `rembg[cpu]==2.0.67` (MIT) en `data/image-tools-venv` y descarga el modelo U2NET en `data/image-models`, ambos excluidos de Git. La primera preparación puede tardar varios minutos. Después, `npm start` sirve el botón **Quitar fondo · local**, sin claves ni facturación y sin enviar la foto a terceros. Se admite una operación a la vez, PNG/JPG/WEBP hasta 18 MB y 32 megapíxeles. El resultado conserva la resolución y la transparencia previa. Los bordes complejos pueden necesitar un retoque externo.

La foto original se incrusta en el documento para poder recuperarla incluso después de cerrar y reabrir el proyecto; esto aumenta el tamaño del documento. Las capas bloqueadas y los códigos QR quedan protegidos de estos ajustes. `UNES_IMAGE_PYTHON` permite elegir un intérprete con las dependencias instaladas.

### Pincel manual de recorte

En **Herramientas → Pincel de recorte**, elige **Borrar** o **Restaurar**, ajusta el diámetro y pulsa **Activar pincel**. Pinta directamente sobre la foto; **Restaurar** recupera únicamente los píxeles de esa zona desde el original, incluida su transparencia previa. No requiere servidor ni servicios de IA. Funciona con fotos encuadradas, ampliadas y giradas.

Cada trazo terminado se guarda y se puede deshacer con Ctrl+Z. **Terminar retoque** sale del modo de pintura; Escape descarta el trazo en curso y conserva los anteriores. Cambiar de selección o de propiedades cierra el pincel. Los retoques se exportan con el diseño y permanecen al reabrirlo. **Editar foto → Restaurar foto original** recupera la imagen completa. El original se conserva incrustado sin modificaciones; cada retoque guarda una versión PNG de la foto.

El pincel incluye **Suavidad** (0 %: borde firme; 100 %: transición amplia) y **Opacidad** (0–100 %), aplicables tanto a borrar como a restaurar. La opacidad limita cada trazo completo: pasar varias veces por el mismo punto sin soltar no aumenta su fuerza; levantar y volver a pintar permite acumular el efecto gradualmente. Para cabello, usa un diámetro pequeño, suavidad alta y opacidad baja. Restaurar mezcla los píxeles con el original respetando su transparencia, sin añadir bordes negros. Los valores predeterminados son 60 % de suavidad y 50 % de opacidad.

La interfaz compacta agrupa los controles de foto, muestra una herramienta desplegada a la vez y explica las opciones disponibles según la selección. La barra contextual reserva una altura estable al seleccionar y se adapta al ancho de pantalla; los paneles, capas y propiedades comparten espaciados más cortos y etiquetas visibles. El ajuste visual conserva la identidad Crystal y las funciones del lienzo.

## Inicio y organización de proyectos

El inicio reúne proyectos pendientes (borradores y en curso), finalizados y acceso a las 36 plantillas. **Mis diseños** permite buscar y filtrar por estado; cada tarjeta ofrece Abrir, un selector Borrador / En curso / Finalizado y el menú Más para duplicar, renombrar o eliminar. Los estados se guardan en SQLite y no cambian el contenido ni las versiones del lienzo. Los documentos anteriores se clasifican inicialmente como borradores.

En **Plantillas**, filtra por categoría y estilo o busca por nombre. **Usar plantilla** crea una copia editable con sus recursos incrustados, conservando la plantilla del catálogo. Antes de abrir otro diseño o importar una plantilla, el editor guarda el proyecto actual y protege los cambios pendientes de sincronización. El inicio también conserva el acceso a Biblioteca y Conexiones de IA.

Si el proyecto actual entra en conflicto con otra pestaña, abrir otro diseño o usar una plantilla conserva primero la última edición local en un proyecto «· recuperación». Solo continúa cuando esa copia se ha guardado; si falla, el trabajo local permanece intacto. Los proyectos también se abren desde la miniatura y el nombre de la tarjeta.

## Biblioteca de elementos y categorías de herramientas

**Elementos** reúne formas, iconos editables, iconos PNG, textos, fotos, marcos, fondos, videos y componentes. Puedes buscar por palabras sin distinguir acentos y filtrar por tipo y tema. **Recientes** conserva los últimos elementos usados en el navegador y **Subir archivo** abre la importación de imágenes y videos.

**Colecciones** reúne 204 iconos en familias como Finanzas, Negocios, Aprendizaje e Internet y redes. Dentro de cada familia se agrupan por estilo visual. Activa **Colocar iconos fuera** o arrastra un icono al área que rodea la página para tenerlo a mano. El proyecto conserva su posición y su imagen. Cuando lo arrastras a la página, aparece en la exportación. En **Formas** puedes añadir rectángulos, círculos y arcos en verde, menta o con contorno.

**Herramientas** permite buscar y explorar Foto, Texto, Formas, Organizar, Lienzo y QR. Los controles existentes mantienen sus eventos y validaciones. Las opciones que requieren otro tipo de selección muestran una indicación, y las capas bloqueadas siguen protegidas. La clasificación no incorpora catálogos privados de terceros ni funciones como marcos o gráficos estadísticos que el motor todavía no ofrece.

Referencia funcional: [biblioteca de elementos de Canva](https://www.canva.com/help/add-elements/) y [uso de la búsqueda en Canva](https://www.canva.com/design-school/resources/using-search-canva-essentials-guide/). Se adapta la lógica de búsqueda y categorías a los recursos disponibles en Tecmilenio Designer.

## Galerías del estudio y generación por tarjetas

El panel **Plantillas** muestra miniaturas de las 36 propuestas del catálogo y las plantillas guardadas en el servidor, con búsqueda y categorías. Usar una abre una copia como proyecto nuevo después de conservar los cambios actuales. La galería completa mantiene la importación y descarga de JSON. **Crear flyer** conserva el editor de composiciones.

**Archivos** se llama ahora **Biblioteca**. Permite subir varios PNG, JPG, WEBP o MP4 (hasta 15 MB por archivo) sin insertarlos automáticamente en el diseño. Incluye miniaturas compactas, búsqueda, filtros por carpeta y tipo, orden reciente o A–Z, renombrado y traslado a carpetas. Pulsa una miniatura o arrástrala para añadir una copia al lienzo. Los recursos se guardan en SQLite. El degradado suave del espacio de trabajo está fuera del lienzo y no se exporta.

**IA → Estudio de IA** inicia con tres bloques de imagen y permite añadir hasta 16 bloques con nombre de capa, imagen o referencia, prompt amplio, tipo de resultado y proveedor/modelo. **Generar pendientes** procesa hasta tres tareas simultáneamente; cada bloque conserva su progreso, error, resultado y cancelación. Cancelar un bloque en espera impide enviarlo al proveedor; los demás continúan. El servidor admite tres trabajos activos y rechaza el exceso con 429. El flujo anterior sigue disponible en **Flujo avanzado y trabajos anteriores**.

- **Imagen / elemento:** usa por defecto AI Horde, gratuito y con generaciones públicas; la cola puede tardar. El resultado es una imagen, no una descomposición automática en objetos.
- **Texto editable:** inserta texto nativo. Texto directo permite preparar contenido sin IA; un modelo de texto configurado puede redactarlo.
- **Diseño completo editable:** la composición local adapta uno de cuatro estilos a un título/brief sin consumir API. Un modelo de texto configurado puede generar la dirección creativa en JSON, validada y compilada a formas y textos nativos; no se ejecuta código del proveedor.

Cada resultado puede arrastrarse o añadirse al diseño actual, con deshacer. Una composición se añade como grupo con identificadores nuevos y se puede desagrupar para editar sus capas; **Abrir como proyecto** conserva el diseño anterior y crea otro. Los resultados nunca sustituyen automáticamente el lienzo durante la generación. Los prompts y resultados terminados se recuperan desde el almacenamiento local del navegador; los trabajos remotos en curso siguen consultables en el apartado avanzado tras recargar. Las claves permanecen exclusivamente en el servidor. Esta función no activa facturación; los proveedores distintos de AI Horde dependen de las credenciales y cuota de la cuenta elegida.

### IA Studio y escenas por capas

El selector visible **Resultado** ofrece **Completo** (una pieza con el contenido del bloque) y **Por capas**. Este último cambia la acción a **Preparar capas**: divide el prompt de sujeto y entorno en bloques independientes sin enviar todavía solicitudes al proveedor. Revisa los bloques creados y pulsa **Generar pendientes**. El tipo de contenido (imagen, texto o diseño editable) sigue disponible en **Contenido y modelo** para los resultados completos. Los bloques guardados se conservan aunque haya más de tres; **+ Bloque** permite añadir nuevos.

**Abrir IA Studio** amplía los mismos bloques a una vista de ventana completa. Cerrar la vista no cancela trabajos. Cada bloque permite nombrar su capa, cargar una referencia PNG/JPG/WEBP de hasta 15 MB o tomar una imagen del lienzo. Al generar con referencia se usan únicamente modelos compatibles con edición de imagen; **Usar como resultado** permite emplear una imagen propia sin generar otra. Los resultados aparecen dentro del bloque y pueden arrastrarse al lienzo; el estudio se recoge al comenzar el arrastre.

**Preparar una escena por capas** aplica reglas locales de sujeto y entorno. «Un pato en un jardín» prepara un bloque de fondo llamado jardín y otro de sujeto llamado pato; «un pato y una mariposa en un jardín» prepara tres. Los prompts excluyen los sujetos del fondo y piden cada sujeto aislado con una perspectiva e iluminación comunes. Es una planificación inicial revisable, no un análisis universal del lenguaje ni segmentación automática de una foto existente. Frases ambiguas se ajustan manualmente mediante bloques, nombres y prompts.

Los bloques nuevos se añaden sin borrar los anteriores. El filtro **Escena actual** limita la generación al plan actual; **Todos los bloques** permite recuperar el resto. Un bloque añadido a la escena actúa como detalle y puede cambiar de función. Cambiar un prompt, referencia o modelo marca su resultado anterior como pendiente y exige actualizarlo antes de insertarlo o componer la escena.

Los sujetos del plan tienen activado **Quitar fondo al terminar · local**, usando el motor rembg instalado en el equipo. Los recortes locales se ejecutan uno por uno; las imágenes remotas siguen generándose en paralelo. La imagen original se conserva y se incrusta al llevar el recorte al lienzo, donde **Herramientas → Foto → Recuperar original** permite restaurarla. Si el recorte falla, se conserva el resultado y se ofrece **Quitar fondo local** para reintentarlo sin volver a generar ni consumir otra solicitud del proveedor.

**Añadir capas de escena** exige que todos sus bloques tengan resultados actualizados y los recortes solicitados estén terminados. Coloca los fondos detrás del contenido actual y los sujetos/detalles delante, adaptando sus posiciones al tamaño del documento. Las capas quedan independientes, con nombres y recursos propios, y toda la incorporación se deshace en un paso. Esto conserva la edición nativa de tamaño, posición, opacidad, efectos y recuperación del original.

### Interfaz Crystal equilibrado

El editor conserva el logotipo aprobado y usa superficies translúcidas con bordes claros, recursos a la izquierda y un lienzo ampliado. Redimensionar y Ampliar lienzo se encuentran en la barra del lienzo. IA Studio dispone de un acceso directo en el pie. El flujo anterior se conserva en **IA → Flujo avanzado y trabajos anteriores**, con sus controles y datos del proyecto; ya no ocupa la zona inferior del editor.

En escritorio, el botón **Capas** de la barra superior abre el listado y las pestañas del inspector permiten alternar entre **Capas** y **Propiedades**. En móvil, ambos controles están en la barra inferior. En **Propiedades → Relleno**, el selector y el campo hexadecimal permiten aplicar colores personalizados a textos y formas. **Ampliar lienzo** recoge los paneles y elegir una categoría vuelve a mostrar los recursos.

La galería lateral de Plantillas reúne las 36 propuestas temáticas, las tres bases originales y los cuatro estilos iniciales de flyer, además de las plantillas personales guardadas. **Básicas y estilos** permite encontrar las siete bases y abrirlas como copia mediante el mismo importador que conserva el proyecto actual. **Ver elementos / Ver plantillas** conecta ambos paneles. Las 16 imágenes de las plantillas de Educación, Publicidad de comida y Publicidad de carreras también están disponibles en **Elementos → Fotos**.

**Inicio** restaura la vista principal y limpia los filtros anteriores. Un error de sincronización se muestra en esa pantalla y permite volver al mismo diseño. **Actualizar** en Elementos reintenta tanto los gráficos e imágenes incluidos como los archivos de Biblioteca, sin duplicar resultados; los avisos de carga se conservan hasta recuperar el catálogo correspondiente.


### Selección, apariencia y fluidez
- En **Herramientas → Selección** y en el pie del lienzo: lazo libre (**L**), marco rectangular (**M**) y mover (**V**). Seleccionan las capas que cruza el contorno, incluyendo grupos y rotación; omiten capas ocultas o bloqueadas. **Shift** añade, **Alt** resta y **Escape** termina. Son herramientas de selección de capas; el retoque de píxeles sigue disponible en Pincel de recorte.
- Cuentagotas del navegador, con selector de color del sistema como alternativa cuando no está disponible. Copiar y pegar estilo conserva contenido y geometría, aplica a capas compatibles y permite deshacer toda la operación de una vez.
- Tema **Claro / Oscuro / Sistema** en Inicio y el editor, con preferencia local persistente. No altera las fotos, colores del diseño, exportaciones ni el logotipo.
- **Fluidez** reduce los efectos decorativos de la interfaz. El arrastre agrupa eventos en un fotograma y reutiliza referencias de las capas; al soltar aplica el último movimiento antes de guardar. No limita la calidad de exportación.


### Galería visual de herramientas
Herramientas muestra 24 tarjetas con iconos SVG, búsqueda y categorías. **Quitar fondo** y **Crear código QR** aparecen primero. Si aún no seleccionaste una foto, las tarjetas de fotografía permiten elegir una imagen desbloqueada del lienzo o abrir Biblioteca. Quitar fondo conserva los botones de restauración y el motor local; QR mantiene la generación gratuita y editable. Las opciones se abren con sus controles originales y permiten volver a la galería. Los iconos y las tarjetas se adaptan a los temas claro y oscuro.


### Efectos
Debajo de Herramientas, **Efectos** permite aplicar contornos (color, grosor y opacidad) y sombras (color, transparencia, desenfoque y desplazamiento) a capas y grupos desbloqueados. Incluye sombras Suave, Definida y Resplandor y permite quitar cada efecto por separado o limpiarlos juntos. En texto, el contorno sigue las letras; en imágenes sigue su silueta a partir de la transparencia; en formas y video sigue el marco. Los efectos conservan el contenido, permiten Deshacer, se guardan con el proyecto y se incluyen en las miniaturas y exportaciones PNG, JPG y PDF. La galería incluye un acceso a Contornos y sombras.

El contorno de las imágenes sin fondo se calcula sobre su transparencia: sigue la silueta y los huecos visibles, conserva la foto original y se recalcula al retocar o encuadrar. Se aplica también a documentos existentes y se conserva en las miniaturas y exportaciones. El rectángulo azul de selección sigue siendo una guía del editor y no se exporta.

En Efectos, los deslizadores ajustan grosor y opacidad del contorno, intensidad y desenfoque de sombra y sus desplazamientos horizontal y vertical. Muestran vista previa al arrastrar sin modificar la foto ni guardar estados intermedios. Al soltar guardan el resultado en una sola operación de Deshacer; Escape cancela el ajuste. Los campos numéricos siguen disponibles para valores exactos.

Selección rápida con ratón: en el modo Mover, mantén el clic y arrastra desde una zona vacía, el fondo o el margen exterior del lienzo para dibujar un cuadro de selección. Al soltar quedan seleccionadas varias capas; Shift añade y Alt resta. Escape o cancelar el arrastre conservan la selección anterior. Los fondos de página y las capas bloqueadas no se incluyen en este cuadro automático. Arrastrar sobre un elemento sigue moviendo la selección.

### Texto creativo
En Elementos → Texto o Efectos → Texto creativo hay ocho presets de texto nativo. Puedes añadirlos con clic o arrastrarlos al lienzo, aplicar su estilo al texto seleccionado y seguir escribiendo con doble clic. Los controles permiten degradados de dos colores, ángulo, volumen tipográfico (0–40 px), dirección e inclinación (perspectiva simulada de −30° a 30°). Se conservan en proyectos, miniaturas y exportaciones PNG/JPG/PDF; no requieren servicios de IA.

### Texto en arco y círculo
Selecciona una capa de texto y abre **Curvar texto** en la barra del lienzo. Elige Recto, Arco o Círculo y arrastra Curvatura (−100 a 100 %); el signo invierte el sentido y ±100 % completa el círculo. La vista previa se guarda al soltar y Escape la cancela. La tipografía se ajusta al espacio disponible de la capa; aumenta su alto para círculos mayores. Con doble clic se edita en línea recta y al terminar recupera la curva, sin perder degradados, contornos ni volumen 3D. Los mismos datos se conservan en proyectos y exportaciones.

### Páginas, carruseles, marcos y componentes
Los documentos de una página conservan su formato anterior. La barra inferior del lienzo permite añadir, duplicar, renombrar, reordenar y eliminar páginas (hasta 30), con Deshacer. Crear carrusel duplica la página base; cada página conserva sus textos, fotos y efectos independientes. Exportar ofrece Página actual o Todas las páginas: PDF multipágina o un ZIP ordenado con PNG/JPG. El PDF mantiene la exportación raster del editor. Las dimensiones pueden variar entre páginas; Redimensionar actúa sobre la página actual.

Con una foto seleccionada, **Marco y máscara** permite círculo/óvalo, rectángulo redondeado, rombo y hexágono. Son recortes reversibles: conservan los píxeles originales, el pincel y el encuadre. Arrastra una foto de Elementos/Biblioteca sobre el marco o usa Reemplazar foto; conserva geometría, máscara y efectos. Sin máscara recupera la vista rectangular. El contorno sigue la silueta recortada y los marcos se guardan y exportan.

En Elementos → **Mis componentes**, guarda una selección con nombre y reutilízala en cualquier proyecto. Las copias se insertan como grupos de capas nativas independientes, sin añadir fondos: puedes editar sus textos, fotos y efectos. Actualizar desde selección cambia la definición de la biblioteca; las copias existentes permanecen independientes. La biblioteca persiste en SQLite; en modo estático usa IndexedDB. Los recursos de todas las páginas se incorporan al descargar el proyecto JSON portable. Los datos y componentes personales permanecen fuera de Git.
### Presentaciones
En Plantillas → **Nueva presentación**, elige panorámica 16:9 o clásica 4:3 y una base Crystal, editorial clara o en blanco. Se crea un proyecto independiente de tres diapositivas con textos y formas nativas editables. Usa la barra de páginas para duplicarlas, reordenarlas o añadir hasta 30. **Presentar** reproduce cualquier proyecto multipágina sin cambiar su página activa ni su historial: flechas, Inicio/Fin, reproducción automática (3–15 segundos), pantalla completa y regreso al editor. El visor usa el mismo renderizador que la exportación para conservar máscaras, degradados y efectos. Los vídeos se muestran como fotograma; no incluye exportación PPTX. Exporta todas las diapositivas en PDF o ZIP de PNG/JPG.

### Animaciones y transiciones
Abre **Animar** en la barra de páginas o en la barra de la selección; también está en Herramientas → Generales → Animación y transiciones. Elige una capa o toda la selección para aplicar entradas de fundido, subida, deslizamiento o zoom, con duración de 0.1–5 s y retraso de 0–10 s. Los grupos seleccionados conservan sus capas independientes.

Cada diapositiva puede tener una transición de fundido, deslizamiento o zoom de 0.1–3 s y una pausa de 1–60 s después del movimiento. **Aplicar y previsualizar** guarda los ajustes y abre el visor en la página actual; Presentar reproduce desde el inicio. La reproducción automática espera a que finalicen las animaciones antes de contar la pausa. Las páginas sin tiempo propio usan la pausa predeterminada del visor. Deshacer permite revertir la configuración.

La vista previa respeta el orden de las capas, máscaras, recorte y efectos usando el renderizador del editor; solo compone imágenes temporales, sin aplanar el proyecto. Al cerrar o cambiar de página libera las imágenes y cancela las animaciones. Se respeta la preferencia del sistema de reducir movimiento. Los proyectos antiguos funcionan sin nuevos campos. Los ajustes de movimiento se conservan en el proyecto JSON, SQLite y componentes; PDF/PNG/JPG siguen siendo exportaciones estáticas, sin vídeo animado.
### Navegación y vista previa del espacio de trabajo
Como complemento del editor Crystal Glass, **Vista previa** muestra la página actual sin cambiar el proyecto ni el historial; **Presentar** conserva el inicio desde la primera diapositiva. El visor incorpora **Ir a diapositiva**. **Ver páginas** abre una cuadrícula con Previsualizar y Editar página como acciones separadas. La cuadrícula usa las miniaturas nativas; la vista previa ampliada usa el renderizador completo.

El deslizador amplía entre 50 y 400 % respecto a **Encajar**, sin redimensionar capas. **Enfocar selección** acerca los elementos elegidos y centra la vista. **Ampliar lienzo** oculta los paneles y recalcula el espacio; el mismo botón o Escape vuelve a mostrarlos. Con el lienzo enfocado, Espacio + arrastrar recorre el área ampliada y Tab / Shift+Tab permite recorrer las capas desbloqueadas; al llegar al extremo continúa la navegación normal de foco.

**Elegir elemento** busca capas visibles por nombre o tipo y las selecciona sin moverlas. Alt + clic muestra los elementos superpuestos bajo el puntero; Alt + arrastrar mantiene su función de mover sin ajuste. Se respetan bloqueos, grupos y edición de texto. Ctrl+Alt+P abre la vista previa. Estas acciones de vista y selección no guardan modificaciones en el diseño.

Referencias de experiencia: [Vistas de página, zoom y pantalla completa de Canva](https://www.canva.com/help/page-view-settings/) y [Navegación al presentar](https://www.canva.com/help/presenting-designs/). Se adaptan los patrones al modelo actual de UNES; no se sustituye su interfaz ni sus herramientas.
### Mantenimiento modular y pruebas internas
La coordinación del editor conserva sus contratos, con módulos separados para DOM de capas, Canvas/exportación y recursos multimedia. Las imágenes se reutilizan dentro de una caché limitada; seleccionar y mover no reconstruye nodos sin cambios visuales. La barra de páginas conserva miniaturas sin cambios y la búsqueda de componentes reutiliza sus definiciones hasta actualizar la biblioteca.

El backend separa HTTP/seguridad, proyectos, biblioteca y trabajos de IA. El listado de Inicio reutiliza metadatos por revisión; no vuelve a interpretar cada imagen embebida en visitas repetidas. `npm run test:backend` verifica contratos locales; `npm run test:smoke` recorre flujos completos con SQLite temporal y proveedor simulado, sin datos reales ni facturación. `/api/diagnostics` requiere sesión local y devuelve solo estado de BD, esquema, almacenamiento, runtime y configuración. No prueba cuota ni conectividad de proveedores.

En **Área segura** hay márgenes horizontales y verticales ajustables y centros opcionales para mantener textos y logotipos alejados del borde. Es una referencia de vista que no altera documentos ni se exporta; no añade sangrado de imprenta. Consulta [arquitectura y validación interna](docs/architecture.md) y [revisión de experiencia Canva](docs/canva-ux-audit.md).
