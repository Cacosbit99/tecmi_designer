# UNES Designer · Grafito y propuestas de identidad

Cinco propuestas generadas con la herramienta integrada imagegen el 30-10-2026. Son láminas PNG de exploración, no el reemplazo del logo actual ni archivos vectoriales definitivos. Los originales se conservan también en la carpeta de imágenes generadas de Codex.

1. `01-ala-modular.png`: dos alas y retorno geométrico en D, sin pluma.
2. `02-monograma-ud.png`: U y D entrelazadas en cian y blanco.
3. `03-lienzo-creativo.png`: D entre esquinas abiertas de encuadre.
4. `04-pluma-orbital.png`: plumín integrado en una órbita con forma de D.
5. `05-cinta-d.png`: cinta continua con un pliegue y cola estilizada.

## Prompts utilizados

Base compartida: “Use case: logo-brand. Create ONE original logo concept presentation for the graphic design application UNES DESIGNER. The supplied image is a BRAND FAMILY STYLE REFERENCE only. Do not reproduce its existing wing-and-pen emblem.”

Cada imagen recibe el concepto correspondiente:

- **Ala modular:** “A new abstract D emblem constructed from two streamlined wing ribbons at its top and one broad smooth lower return. Give it a carefully designed rectangular negative-space counter reminiscent of a canvas corner. NO pen nib, no circular nib hole.”
- **Monograma UD:** “An original interlocking U and D monogram. Both U and D must be legible in one bold minimal geometrical symbol, with balanced rounded corners and a single subtle diagonal cut suggesting creative movement. Use cyan for the U and ice white for the D where helpful, with generous graphite negative space.”
- **Lienzo creativo:** “Two offset open canvas corners around a bold abstract D, composed as a single compact coherent mark. Suggest the precision of a graphic editor's crop frame, with solid broad geometric strokes and asymmetrical creative rhythm.”
- **Pluma orbital:** “A minimal bold fountain pen nib with a clear round breathing hole, integrated into one open orbital stroke forming a D. The nib and orbit must read as a single iconic creative-design symbol.”
- **Cinta D:** “A single broad folded ribbon forming an unmistakable uppercase D, with one crisp diagonal fold and tapered flying tail. Use clever negative space and a strong rounded exterior so it works at 32 pixels.”

Presentación compartida: lámina cuadrada en grafito neutro `#202226`, símbolo grande en cian `#00CEDD` y blanco hielo, título numerado, divisor fino y versión horizontal con el mismo símbolo y el nombre exacto “UNES DESIGNER”. Formas simples y geométricas, sin fotografía, maquetas, resplandor, metal ni texto adicional. Referencia: la propuesta previa “Ala + trazo”.

## Tema de interfaz

`appearance.js` añade Grafito como preferencia persistente. Conserva `data-theme=dark` para reutilizar los controles existentes y aplica `data-palette=graphite`. `graphite-theme.css` cambia solo superficies y controles de la interfaz; el lienzo, recursos, muestras de color y logo mantienen sus colores propios. Al elegir Claro, Oscuro o Sistema se retira la paleta Grafito.
