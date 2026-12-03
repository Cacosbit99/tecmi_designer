# BRIEF CLAUDE · Tecmi Designer — Fase 2: corrección, revisión y landing v1.7

**Repo:** `Cacosbit99/tecmi_designer`, clon en `~/workspace/tecmi_designer`, rama `main`.
**Orden de Yorjan (2026-12-03):** tras la fase de Codex (iconos y plantillas), Claude **revisa el programa** y genera una **landing page** que se sube al repositorio.

## Estado que recibes (verificado por Mat, coordinador)
- Commit local `f2b809f` (ahead 1, **SIN push**): 200 iconos nuevos + 10 plantillas + versión 1.7.0. Detalle en `docs/ICONOS-V17.md`.
- ⚠️ **Regresión abierta:** con el árbol v1.6.1, `tests/creative-home.test.cjs` y `tests/home-dashboard.test.cjs` pasan **9/9**; con los cambios v1.7 fallan **7/9** («Home no llegó al estado esperado»). Ya verificado por Mat: sin IDs/URLs duplicadas en `dist/icons/catalog.json`, sin archivos faltantes, `node --check` OK en los JS. Sospechosos: `dist/template-gallery/catalog.json` (+10), `dist/template-gallery/resources.json` (modificado) y lo que Home cargue de ellos al inicio.

## Tarea 1 · Corregir la regresión (prioridad)
Diagnostica la causa raíz y corrige **sin revertir** el contenido v1.7 (iconos, plantillas, versión). La suite completa (`npm test` y, si aplica, `npm run test:all`) debe quedar en verde. Si algún cambio de Codex en `tests/` enmascara un problema real en vez de reflejar la entrega, corrígelo y anótalo.

## Tarea 2 · Revisión del programa
Revisión general de cordura tras la ampliación de la biblioteca: que la biblioteca de iconos cargue y filtre bien con 434 entradas (rendimiento y búsqueda), que la galería abra las 79 plantillas, y que no queden referencias rotas. Correcciones menores y seguras sí; rediseños no.

## Tarea 3 · Landing page (en el repo)
Página atractiva, **colores institucionales de Tecmilenio** (verde institucional y su paleta), español, mobile first. Ubícala donde mejor encaje con la estructura del repo (p. ej. `landing/` o `docs/` si se servirá con GitHub Pages) y documenta cómo se publica. Debe contener:
1. **Presentación del producto** (qué es Tecmi Designer, capturas/funciones clave, versión **1.7.0**).
2. **Botón de descarga de la versión final** para Windows (el repo ya distribuye instalador; revisa Releases y enlaza el asset correcto).
3. **Descarga para Android** (revisa qué artefacto Android existe en el repo/Releases y enlázalo; si solo hay proyecto, déjalo preparado y anota qué falta).
4. **Aplicativo macOS:** deja el proyecto listo para construirlo (target mac en electron-builder) y, si el repo usa GitHub Actions, el flujo para generar el instalador de macOS en un runner de macOS (desde esta máquina Linux no se puede firmar un .dmg). Anota en la landing el estado real: si aún no hay binario de macOS descargable, la sección lo indica con elegancia en vez de un botón roto.
5. **Contador de descargas:** suma real desde la API pública de GitHub Releases (download_count de los assets) y muéstrala en la página; si la API falla, degrada sin romper la página.
6. **Sección de creadores:** apartado listo con espacios para **foto, nombre y rol** (Yorjan agregará las fotos después): usa marcadores neutros y deja indicado en el código dónde se coloca cada foto.

## Cierre
- Suite completa en verde → **push a `main`** (incluye el commit v1.7 que ya está local y los tuyos).
- Si el push falla por red, deja todo comiteado y reporta el error exacto.
- Deja el resumen en `docs/LANDING-V17.md`: causa raíz de la regresión y su arreglo, qué revisaste, dónde quedó la landing y cómo se publica, estado real de cada descarga (Windows/Android/macOS) y del contador.
