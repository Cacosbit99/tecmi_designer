# BRIEF CODEX · Tecmi Designer v1.7 — Biblioteca de iconos + plantillas

**Repo:** `Cacosbit99/tecmi_designer` (clon local en `~/workspace/tecmi_designer`, rama `main`).
**Orden de Yorjan (2026-12-03):** ampliar la biblioteca de iconos tipo Canva y agregar plantillas. Al terminar esta fase, Claude revisará el programa y creará la landing (fase posterior, NO es parte de este brief).

## Contexto verificado del repo
- Versión actual: **1.6.1** (`package.json`). Esta entrega la sube a **1.7.0**.
- Los iconos viven en `dist/icons/` (PNG) y se registran en `dist/icons/catalog.json` con el esquema existente: `{id, name, category, tags, url, style}` — url = `/icons/<id>.png`. Ya hay **234 iconos** (categorías Aprendizaje, Ciencia, colecciones de banderas, etc., estilo «3D clásico»). **No borrar ni renombrar ninguno.**
- Las plantillas viven en `dist/template-gallery.js` + `dist/template-gallery/assets/`. Estudia cómo se declara una plantilla ahí y sigue el mismo patrón exacto.

## Entrega 1 · 200 iconos NUEVOS
Todos en **PNG con fondo transparente**, **512×512 px**, **peso optimizado** (meta: ≤ 60 KB por icono sin perder calidad visible; usa compresión/cuantización PNG al final, p. ej. con PIL/pngquant si está disponible). Nombre de archivo = id en kebab-case español, sin tildes (como los existentes).

Distribución por categoría (200 exactos):
- **Finanzas — 40:** billete, moneda, tarjeta de crédito, alcancía, gráfica de barras ascendente, gráfica de línea, calculadora, banco, cartera, bolsa de dinero, candado de seguridad financiera, factura, recibo, porcentaje, diamante, lingote, cajero, transferencia, moneda digital, cofre, balanza de presupuesto, flecha de ganancia, flecha de pérdida, calendario de pagos, firma de contrato financiero, casa/hipoteca, auto a crédito, seguro (escudo con check), inversión (planta de monedas), bolsa de valores (campana), etc. — completa hasta 40 sin repetir conceptos.
- **Negocios — 40:** maletín, apretón de manos, oficina/edificio corporativo, equipo de personas, líder con megáfono, objetivo/diana, estrategia (tablero de ajedrez), presentación (pantalla con gráfica), reunión (mesa), calendario laboral, reloj de oficina, teléfono de escritorio, correo corporativo, organigrama, medalla de logro, trofeo, llave de éxito, engranajes, bombilla de idea, cohete de emprendimiento, tienda, fábrica, camión de logística, caja de inventario, código de barras, etc. — hasta 40 sin repetir.
- **Internet y tecnología — 40:** globo web, wifi, nube, servidor, base de datos, candado digital, huella digital, código `</>`, ventana de navegador, lupa de búsqueda, enlace/cadena, compartir, descarga, subida, nube de descarga, smartphone, laptop, tablet, monitor, teclado, mouse, auriculares, cámara web, robot/IA, chip, satélite, antena, batería, enchufe USB, código QR, escudo antivirus, papelera, carpeta digital, etc. — hasta 40 sin repetir.
- **Marketing y redes sociales — 30:** megáfono, corazón, pulgar arriba, comentario/burbuja, campana de notificaciones, hashtag, cámara, video/play, micrófono de podcast, correo, globo de mensaje, estrella, etiqueta de precio, carrito, altavoz, calendario de contenido, estadísticas de audiencia, embudo de ventas, imán de clientes, etc. — hasta 30 sin repetir.
- **Oficina y productividad — 25:** carpeta, documento, clip, tijeras, regla, lápiz óptico, notas adhesivas, pizarrón, archivero, impresora, grapadora, sello, sobre, agenda, lista de tareas con checks, temporizador, café de oficina, planta de escritorio, etc. — hasta 25 sin repetir.
- **Comercio — 25:** carrito de compras, bolsa de compras, tienda en línea, caja registradora, etiqueta de oferta, código de barras, escáner, paquete/caja, camión de reparto, pin de ubicación de tienda, vitrina, tarjeta de regalo, moneda en mano, báscula, etc. — hasta 25 sin repetir.

Distribución por estilo (los decide este brief; regístralo en el campo `style` del catálogo):
- **100 en «3D cartoon»** — el estilo aprobado por Yorjan: 3D moderno, glossy, formas redondeadas y chunky, **sombra suave y relieve**, colores vibrantes. (Finanzas 20 · Negocios 20 · Internet 20 · Marketing 15 · Oficina 12 · Comercio 13.)
- **60 en «3D clásico»** — para convivir con la biblioteca actual. (10/10/15/10/8/7 por categoría en el mismo orden.)
- **40 en «Plano 2D»** — flat, limpio, 2–3 colores. (10/10/5/5/5/5 por categoría en el mismo orden.)

Reglas de generación:
- Genera sobre fondo sólido magenta #FF00FF (o el método que uses) y **quita el fondo** dejando alfa real; verifica el alfa de cada PNG (esquinas transparentes).
- Nada de texto dentro de los iconos (salvo símbolos universales como %, $, </>, #).
- Sin marcas de agua. Un solo objeto por icono, centrado, con margen uniforme.
- Al terminar: **actualiza `dist/icons/catalog.json`** añadiendo las 200 entradas con id/name/category/tags/url/style siguiendo el formato existente (tags en español e inglés mezclados, como los actuales), y verifica que cada url exista en disco.
- Optimiza el peso AL FINAL sobre todos los nuevos y reporta peso promedio y total de la tanda.

## Entrega 2 · 10 plantillas NUEVAS
En `dist/template-gallery/` siguiendo el patrón de `dist/template-gallery.js`: temas útiles para una institución educativa y negocios (p. ej.: anuncio de curso, promoción de inscripción, felicitación de graduación, evento/campus, oferta comercial, vacante laboral, webinar, logro/certificado, temporada/fiesta, lanzamiento de producto). Assets en `dist/template-gallery/assets/` con el mismo criterio de peso optimizado.

## Entrega 3 · Versión 1.7.0
- `package.json`: `"version": "1.7.0"`.
- Si la versión aparece en otro lugar visible (Android `versionName`/`versionCode` en `android/`, desktop, README), actualízala de forma coherente (versionCode +1 si existe) y anota dónde.

## Cierre
- Corre las pruebas del repo (`npm test`) y reporta el resultado; no debe romperse nada.
- Commits lógicos (iconos por categoría, plantillas, versión) y **push a `main`**. Si el push falla por red, deja los commits hechos y repórtalo con el error exacto.
- Actualiza un resumen final en el propio brief (sección «Resultado») o en `docs/ICONOS-V17.md`: conteos por categoría/estilo, peso total, archivos tocados y resultado de pruebas.
