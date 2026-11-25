# Proveedores para pruebas — 14 de octubre de 2026

## Selección

| Proveedor | Estado verificado en sus fuentes | Uso en Tecmilenio Designer |
| --- | --- | --- |
| Google Gemini | Algunos modelos de texto tienen cuota gratuita. Los modelos actuales de generación de imagen y Veo no ofrecen free tier de API. | Alternativa de texto que requiere clave; no activada. No se presenta la generación de imagen/video como gratuita. |
| AI Horde | Generación gratuita con trabajadores voluntarios y acceso anónimo de menor prioridad. El contrato del acceso anónimo obliga a compartir generaciones con LAION. | Conector predeterminado de imagen/edición para material de prueba; no necesita clave privada ni facturación. |
| Cloudflare Workers AI | Cuota de 10,000 neuronas diarias en Workers Free; requiere cuenta y token. | Alternativa futura si se configura una cuenta propia; no se crea cuenta ni se activa facturación. |

Fuentes: [Google](https://ai.google.dev/gemini-api/docs/pricing), [AI Horde](https://aihorde.net/docs/image/), [contrato de AI Horde](https://github.com/Haidra-Org/AI-Horde/blob/main/horde/apis/models/stable_v2.py), [Cloudflare](https://developers.cloudflare.com/workers-ai/platform/pricing/).

## Conector gratuito

El navegador solicita un trabajo a `https://aihorde.net/api/v2/generate/async`, consulta `/generate/check/{id}` y obtiene el recurso de `/generate/status/{id}` una vez terminado. Se envía `r2:false` para recibir WEBP base64 y poder incrustarlo en el proyecto y exportarlo al lienzo. Se limita a una imagen pequeña y 20 pasos. El número de trabajo, la posición en cola y los errores reales se muestran en el bloque. Al detener la espera se solicita cancelar el trabajo de AI Horde.

Las pruebas comprueban el payload, el recurso, los errores y la cancelación con respuestas controladas. **No se confirmó una generación real:** este entorno recibió HTTP 403 al acceder al API de AI Horde. El sitio muestra cualquier fallo de conexión; no incorpora un resultado simulado.

Las promociones de saldo gratuito que requieren una cuenta de pago no se activan automáticamente. Para video o modelos de Google se necesita una cuenta propia y credenciales configuradas en el servidor.
