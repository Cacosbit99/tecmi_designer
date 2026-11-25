# Versión 1.0 · Contenido y trabajo local desde Codex

El editor conserva Crystal Glass y el perfil de datos existente. No cambia el formato nativo de los proyectos (`version: 1`); la versión de la aplicación pasa a 1.0.0.

## Familias y anuncio de restaurante

En **Elementos → Familias de elementos** se incluyen tres familias, con seis tarjetas horizontales por familia:

- Gastronomía: hamburguesa, pizza, café, cubiertos, chef y delivery.
- Marketing y redes: megáfono, móvil, conversación, oferta, estadísticas y favorito.
- Educación: libro, birrete, ciencia, idea, diploma y lápiz.

Cada tarjeta inserta un grupo de capas nativas con identificadores nuevos. Puedes moverlo, cambiar colores y tamaños, desagruparlo o editar sus partes. No sustituye los elementos anteriores.

En **Plantillas → Plantillas de tus paquetes**, abre **Brasa & Olivo · Restaurante parallax**. Es una propuesta de marca ficticia, con fotografía generada para esta demostración. Tiene quince capas editables y cinco capas con profundidad. Edita la marca y los textos para adaptarlos a un restaurante real.

**Animar → Parallax · Profundidad** permite cambiar cuánto se mueve cada elemento. **Vista previa / Presentar** reproduce un movimiento suave continuo y responde al puntero. **Exportar interactivo .html** genera una composición autónoma que funciona sin servidor ni recursos externos. La edición original permanece en el archivo `.unes`. PNG/JPG/PDF conservan el diseño estático; no se ofrece exportación MP4 en esta versión. Se respeta la preferencia de movimiento reducido.

## Añadir contenido sin instalador

Desde **Elementos → ＋ Contenido**, o **Configuración → Contenido y desarrollo local**, importa un paquete JSON. También puedes abrir la carpeta de contenido, escribir un paquete desde Codex y pulsar **Actualizar contenido**. El servidor vuelve a leer las definiciones; no necesita reiniciarse.

En la app de escritorio la carpeta es `%APPDATA%\Tecmilenio Designer\content-packs`. En el servidor de desarrollo se utiliza `data/content-packs`. Se combinan los paquetes incluidos en `dist/packs` con los del perfil; un paquete local con el mismo identificador sustituye su definición incluida. Al importar una nueva versión se conserva el JSON anterior en `history/`.

El paquete es **datos, no un plugin de código**. No ejecuta JavaScript ni instala dependencias. Ejemplo mínimo:

```json
{
  "format": "unes-content-pack",
  "schemaVersion": 1,
  "id": "mi-familia",
  "name": "Mi familia de elementos",
  "version": "1.0.0",
  "items": [{
    "id": "tarjeta",
    "name": "Tarjeta azul",
    "category": "Marketing",
    "type": "element",
    "document": {
      "version": 1, "name": "Tarjeta", "width": 240, "height": 240,
      "background": "#ffffff", "flow": [],
      "layers": [{
        "id": "forma", "type": "rect", "name": "Tarjeta",
        "x": 20, "y": 20, "w": 200, "h": 200,
        "color": "#2563eb", "radius": 20, "opacity": 1,
        "visible": true, "locked": false
      }]
    }
  }]
}
```

Usa `type: "template"` para una plantilla completa. Imágenes, videos y fuentes propias deben estar incluidos como data URI en el documento. No se admiten recursos externos ni referencias a la base de otra instalación. Límite de 32 MB y 100 elementos por paquete; se limita también la lectura acumulada del catálogo para evitar cargar indefinidamente carpetas grandes.

Los proyectos que ya utilizaron un elemento conservan su copia: actualizar un paquete no modifica diseños existentes. Los respaldos de biblioteca incluyen esas copias y sus recursos. Para trasladar las definiciones reutilizables de los paquetes, exporta su JSON o conserva también la carpeta `content-packs`.

## Cambiar el software desde Codex sin reconstruir Electron

1. Abre **Configuración → Contenido y desarrollo local → Modo local para trabajar desde Codex**.
2. Ejecuta `npm ci` en el repositorio si es una copia nueva. Pulsa **Vincular repositorio local** y selecciona la raíz del código fuente de Tecmilenio Designer 1.0 o posterior.
3. Cierra y abre la aplicación. Electron usará el servidor y la interfaz de esa carpeta, con el runtime Node incluido y el mismo perfil de proyectos.
4. Después de modificar HTML/CSS/JavaScript del editor, usa **Guardar y recargar cambios**. Antes de recargar se confirma la persistencia de los cambios. Si cambias código del backend, usa **Configuración → Actualizaciones locales → Guardar, respaldar y reiniciar** o cierra y abre normalmente para reiniciar el servidor. El panel compara huellas del código aunque no cambie el número de versión.
5. **Usar versión instalada** vuelve al código incluido al reiniciar. Los datos y las copias locales permanecen en el mismo perfil y puerto.

Este modo ejecuta código local del repositorio que selecciones. No descarga ni ejecuta actualizaciones remotas, no carga `.env` automáticamente y no cambia ajustes de seguridad. Los paquetes JSON no pueden activarlo; la vinculación solo se ofrece mediante el diálogo nativo del proceso principal. Si la carpeta deja de ser válida, el arranque informa del error sin sustituir el perfil.

Los cambios del proceso principal de Electron, su preload, las dependencias o el runtime siguen necesitando una nueva compilación. Para una versión estable reproducible: desactiva el modo local, ejecuta `npm test`, `npm run test:smoke`, `npm run desktop:build` y `npm run desktop:verify`. El instalador no incorpora proyectos, claves ni paquetes locales del usuario; solo los paquetes que hayas añadido a `dist/packs` en el repositorio.

## Reproducir las familias incluidas

`node scripts/build-starter-pack.cjs` genera `dist/packs/creative-starter.json` a partir de primitivas nativas y la fotografía `dist/restaurant/brasa-hero.png`. Ambos forman parte del repositorio. Las familias se pueden editar en el generador o como JSON, comprobarse con las pruebas y copiarse al perfil local antes de preparar la próxima versión estable.
