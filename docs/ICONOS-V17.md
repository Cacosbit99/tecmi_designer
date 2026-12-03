# Tecmi Designer v1.7.0 — Biblioteca de iconos y plantillas

**Fecha:** 2026-12-03 · **Fase 1 (Codex):** contenido generado · **Cierre verificado por Mat (coordinador).**

## Iconos nuevos: 200 exactos
Registrados en `dist/icons/catalog.json` (434 entradas en total; 234 previas intactas). Sin IDs ni URLs duplicadas; las 434 URLs existen en disco.

| Categoría | Nuevos |
| --- | --- |
| Finanzas | 40 |
| Negocios | 40 |
| Internet y tecnología | 40 |
| Marketing y redes sociales | 30 |
| Oficina y productividad | 25 |
| Comercio | 25 |

| Estilo | Cantidad |
| --- | --- |
| 3D cartoon (moderno, sombra y relieve) | 100 |
| 3D clásico | 60 |
| Plano 2D | 40 |

Formato: PNG transparente, 512×512. **Peso de la tanda nueva: 1,432,822 bytes en total, promedio 7.2 KB por icono** (meta ≤ 60 KB).

## Plantillas nuevas: 10
Galería en `dist/template-gallery/catalog.json`: de 69 a **79** plantillas.

## Versión
`package.json`, `dist/index.html` (etiqueta visible y cache-busting), `android/app/build.gradle` y README actualizados a **1.7.0**.

## ⚠️ Estado de pruebas al cierre de la fase 1 (verificado por Mat)
- Con el árbol limpio v1.6.1: `tests/creative-home.test.cjs` + `tests/home-dashboard.test.cjs` = **9/9 pasan**.
- Con los cambios v1.7: **7/9 fallan** («Home no llegó al estado esperado»). El catálogo de iconos no tiene duplicados ni archivos faltantes y los JS pasan `node --check`; la causa raíz queda **pendiente de diagnóstico en la fase 2 (Claude)**: no se hace push hasta que la suite completa pase.
- Los cambios de Codex en `tests/` (versión 1.7.0, conteo de plantillas 79, icono «lapiz-optico») son coherentes con la entrega.

## Fase 2 (Claude, encadenada)
1. Diagnosticar y corregir la regresión de Home sin revertir el contenido v1.7.
2. Revisión general del programa.
3. Landing page (descarga, contador, Android y macOS, colores Tecmilenio, sección de creadores).
4. Push a `main` solo con la suite en verde.

## Resultado de la fase 2
Regresión resuelta: las pruebas de Home tenían fijo el conteo de 69 plantillas. Ver [LANDING-V17.md](LANDING-V17.md).
